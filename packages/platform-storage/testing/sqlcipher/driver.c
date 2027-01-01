// Test helper: one connection to the SQLCipher that ships in expo-sqlite, driven over stdin and stdout, so tests on a
// computer use a real encrypted file. It opens, runs and closes the way expo-sqlite's native module does: sqlite3_open,
// exsqlite3_exec for execAsync, prepare/bind/step for the rest, exsqlite3_close. Built by buildSqlCipherDriver.ts.
//
// It can also stop like a phone that loses power: `driver <n> <loses>` ends just before file operation n (write, truncate,
// sync, delete) or, for a write, halfway through it. <loses> says what happens to writes that were never synced:
//   nothing     all of them reach the file (the app was killed, the phone stayed on)
//   everything  none of them do
//   everySecond only every second one does (a disk may write in any order)
//
// expo-sqlite renames SQLite: sqlite3_open is exsqlite3_open there.
//
// Request:  op (1 byte), length (4 bytes, little endian), payload. Answer: 0 or 1 (error), length, payload.
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
#include "sqlite3.h"

#define STOPPED_EXIT_CODE 86

static void fail(const char *what) {
  fprintf(stderr, "sqlcipher driver: %s\n", what);
  exit(2);
}

static void *allocate(size_t size) {
  void *memory = malloc(size ? size : 1);
  if (!memory) fail("out of memory");
  return memory;
}

// ---- Stopping, and losing writes that were not synced -------------------------------------------------------------

typedef struct Unsynced {
  struct Unsynced *previous;
  dev_t device;
  ino_t inode;
  char path[4096];
  off_t offset;
  size_t oldLength;
  unsigned char *old;
  off_t oldFileSize;
} Unsynced;

static Unsynced *unsynced = NULL;
static long operations = 0;
static long stopAt = 0;
static enum { LOSES_NOTHING, LOSES_EVERYTHING, LOSES_EVERY_SECOND } loses = LOSES_NOTHING;

static ssize_t (*realPwrite)(int, const void *, size_t, off_t);
static int (*realFtruncate)(int, off_t);
static int (*realUnlink)(const char *);

static void pathOf(int fd, char *path, size_t size) {
#ifdef __APPLE__
  (void)size;
  if (fcntl(fd, F_GETPATH, path) != 0) fail("no path for an open file");
#else
  char link[64];
  snprintf(link, sizeof link, "/proc/self/fd/%d", fd);
  ssize_t length = readlink(link, path, size - 1);
  if (length < 0) fail("no path for an open file");
  path[length] = 0;
#endif
}

// Keeps what the file held at this place, so a stop can bring it back.
static void remember(int fd, off_t offset, size_t length) {
  if (loses == LOSES_NOTHING) return;
  struct stat info;
  if (fstat(fd, &info) != 0) fail("fstat");
  Unsynced *entry = allocate(sizeof *entry);
  entry->device = info.st_dev;
  entry->inode = info.st_ino;
  pathOf(fd, entry->path, sizeof entry->path);
  entry->offset = offset;
  entry->oldFileSize = info.st_size;
  entry->old = allocate(length);
  ssize_t read = pread(fd, entry->old, length, offset);
  if (read < 0) fail("pread");
  entry->oldLength = (size_t)read;
  entry->previous = unsynced;
  unsynced = entry;
}

static void stop(void) {
  int index = 0;
  for (Unsynced *entry = unsynced; entry; entry = entry->previous, index++) {
    if (loses == LOSES_EVERY_SECOND && index % 2 == 1) continue;
    int fd = open(entry->path, O_RDWR);
    if (fd < 0) continue; // deleted since
    if (pwrite(fd, entry->old, entry->oldLength, entry->offset) != (ssize_t)entry->oldLength) fail("undo");
    if (loses == LOSES_EVERYTHING && ftruncate(fd, entry->oldFileSize) != 0) fail("undo size");
    close(fd);
  }
  _exit(STOPPED_EXIT_CODE);
}

static int isStopHere(void) {
  operations++;
  return stopAt > 0 && operations == stopAt;
}

static ssize_t driverPwrite(int fd, const void *data, size_t length, off_t offset) {
  int stopHere = isStopHere();
  remember(fd, offset, length);
  if (stopHere) {
    realPwrite(fd, data, length / 2, offset);
    stop();
  }
  return realPwrite(fd, data, length, offset);
}

static int driverFtruncate(int fd, off_t size) {
  if (isStopHere()) stop();
  struct stat info;
  if (fstat(fd, &info) != 0) fail("fstat");
  if (size < info.st_size) remember(fd, size, (size_t)(info.st_size - size));
  return realFtruncate(fd, size);
}

static int driverUnlink(const char *path) {
  if (isStopHere()) stop();
  return realUnlink(path);
}

// SQLite calls fsync directly, so its source is compiled with -Dfsync=driverFsync (buildSqlCipherDriver.ts).
int driverFsync(int fd) {
  if (isStopHere()) stop();
  struct stat info;
  if (fstat(fd, &info) != 0) fail("fstat");
  Unsynced **link = &unsynced;
  while (*link) {
    Unsynced *entry = *link;
    if (entry->device == info.st_dev && entry->inode == info.st_ino) {
      *link = entry->previous;
      free(entry->old);
      free(entry);
    } else {
      link = &entry->previous;
    }
  }
  return fsync(fd);
}

static sqlite3_syscall_ptr replaceCall(exsqlite3_vfs *vfs, const char *name, sqlite3_syscall_ptr replacement) {
  sqlite3_syscall_ptr original = vfs->xGetSystemCall(vfs, name);
  if (!original || vfs->xSetSystemCall(vfs, name, replacement) != SQLITE_OK) fail("cannot watch file operations");
  return original;
}

static void planStop(const char *at, const char *lose) {
  stopAt = atol(at);
  if (strcmp(lose, "everything") == 0) loses = LOSES_EVERYTHING;
  else if (strcmp(lose, "everySecond") == 0) loses = LOSES_EVERY_SECOND;
  else if (strcmp(lose, "nothing") != 0) fail("unknown kind of loss");
}

static void watchFiles(void) {
  exsqlite3_vfs *vfs = exsqlite3_vfs_find(NULL);
  if (!vfs) fail("no file system");
  realPwrite = (ssize_t(*)(int, const void *, size_t, off_t))replaceCall(vfs, "pwrite", (sqlite3_syscall_ptr)driverPwrite);
  realFtruncate = (int (*)(int, off_t))replaceCall(vfs, "ftruncate", (sqlite3_syscall_ptr)driverFtruncate);
  realUnlink = (int (*)(const char *))replaceCall(vfs, "unlink", (sqlite3_syscall_ptr)driverUnlink);
}

// ---- Requests and answers -----------------------------------------------------------------------------------------

typedef struct {
  unsigned char *data;
  size_t length;
  size_t capacity;
} Buffer;

static void append(Buffer *buffer, const void *data, size_t length) {
  if (buffer->length + length > buffer->capacity) {
    buffer->capacity = (buffer->length + length) * 2;
    buffer->data = realloc(buffer->data, buffer->capacity);
    if (!buffer->data) fail("out of memory");
  }
  if (length) memcpy(buffer->data + buffer->length, data, length);
  buffer->length += length;
}

static void appendSized(Buffer *buffer, const void *data, uint32_t length) {
  append(buffer, &length, 4);
  append(buffer, data, length);
}

static void readFully(void *target, size_t length) {
  if (length && fread(target, 1, length, stdin) != length) exit(0); // the test is gone
}

static void answer(unsigned char status, const void *data, size_t length) {
  uint32_t size = (uint32_t)length;
  fwrite(&status, 1, 1, stdout);
  fwrite(&size, 4, 1, stdout);
  if (length) fwrite(data, 1, length, stdout);
  fflush(stdout);
}

static void answerError(sqlite3 *db) {
  const char *message = exsqlite3_errmsg(db);
  answer(1, message, strlen(message));
}

// As expo-sqlite reports a failed query (SQLiteResult.swift, SQLiteError.h). exec and open give the text only.
static void answerQueryError(sqlite3 *db, int code) {
  char message[1024];
  snprintf(message, sizeof message, "Error code %d: %s", code, exsqlite3_errmsg(db));
  answer(1, message, strlen(message));
}

static uint32_t takeLength(const unsigned char **at) {
  uint32_t length;
  memcpy(&length, *at, 4);
  *at += 4;
  return length;
}

static int bindValue(exsqlite3_stmt *statement, int index, const unsigned char **at) {
  unsigned char type = *(*at)++;
  uint32_t length = takeLength(at);
  const void *data = *at;
  *at += length;
  double number;
  switch (type) {
    case 'n': return exsqlite3_bind_null(statement, index);
    case 't': return exsqlite3_bind_text(statement, index, data, (int)length, SQLITE_TRANSIENT);
    case 'b': return exsqlite3_bind_blob(statement, index, data, (int)length, SQLITE_TRANSIENT);
    case 'i':
    case 'f':
      memcpy(&number, data, 8);
      return type == 'i' ? exsqlite3_bind_int64(statement, index, (sqlite3_int64)number)
                         : exsqlite3_bind_double(statement, index, number);
    default: fail("unknown value type"); return SQLITE_ERROR;
  }
}

static void appendColumn(Buffer *rows, exsqlite3_stmt *statement, int column) {
  double number;
  switch (exsqlite3_column_type(statement, column)) {
    case SQLITE_NULL:
      append(rows, "n", 1);
      appendSized(rows, NULL, 0);
      return;
    case SQLITE_INTEGER:
    case SQLITE_FLOAT:
      number = exsqlite3_column_double(statement, column);
      append(rows, "f", 1);
      appendSized(rows, &number, 8);
      return;
    case SQLITE_BLOB:
      append(rows, "b", 1);
      appendSized(rows, exsqlite3_column_blob(statement, column), (uint32_t)exsqlite3_column_bytes(statement, column));
      return;
    default:
      append(rows, "t", 1);
      appendSized(rows, exsqlite3_column_text(statement, column), (uint32_t)exsqlite3_column_bytes(statement, column));
  }
}

// Payload: the SQL, then the number of values and the values. Answer: column names, then the rows.
static void query(sqlite3 *db, const unsigned char *payload) {
  const unsigned char *at = payload;
  uint32_t sqlLength = takeLength(&at);
  exsqlite3_stmt *statement = NULL;
  int code = exsqlite3_prepare_v2(db, (const char *)at, (int)sqlLength, &statement, NULL);
  at += sqlLength;
  uint32_t values = takeLength(&at);
  for (uint32_t index = 1; code == SQLITE_OK && index <= values; index++) code = bindValue(statement, (int)index, &at);
  if (code != SQLITE_OK) {
    answerQueryError(db, code);
    exsqlite3_finalize(statement);
    return;
  }
  Buffer result = {0};
  uint32_t columns = (uint32_t)exsqlite3_column_count(statement);
  append(&result, &columns, 4);
  for (uint32_t column = 0; column < columns; column++) {
    const char *name = exsqlite3_column_name(statement, (int)column);
    appendSized(&result, name, (uint32_t)strlen(name));
  }
  while ((code = exsqlite3_step(statement)) == SQLITE_ROW) {
    for (uint32_t column = 0; column < columns; column++) appendColumn(&result, statement, (int)column);
  }
  if (code == SQLITE_DONE) answer(0, result.data, result.length);
  else answerQueryError(db, code);
  exsqlite3_finalize(statement);
  free(result.data);
}

int main(int argumentCount, char **arguments) {
  if (argumentCount == 3) planStop(arguments[1], arguments[2]);
  watchFiles();
  sqlite3 *db = NULL;
  for (;;) {
    unsigned char op;
    uint32_t length;
    readFully(&op, 1);
    readFully(&length, 4);
    unsigned char *payload = allocate((size_t)length + 1);
    readFully(payload, length);
    payload[length] = 0;
    double count;
    switch (op) {
      case 'O':
        if (exsqlite3_open((const char *)payload, &db) == SQLITE_OK) answer(0, NULL, 0);
        else answerError(db);
        break;
      case 'E':
        if (exsqlite3_exec(db, (const char *)payload, NULL, NULL, NULL) == SQLITE_OK) answer(0, NULL, 0);
        else answerError(db);
        break;
      case 'Q':
        query(db, payload);
        break;
      case 'C':
        if (exsqlite3_close(db) == SQLITE_OK) {
          db = NULL;
          answer(0, NULL, 0);
        } else {
          answerError(db);
        }
        break;
      case 'N': // how many file operations so far
        count = (double)operations;
        answer(0, &count, 8);
        break;
      default:
        fail("unknown request");
    }
    free(payload);
  }
}
