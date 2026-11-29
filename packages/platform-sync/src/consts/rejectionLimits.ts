// When the client stops pushing a change the server keeps refusing (architecture 5.3.2, decision 5).
// Only server answers count. `unanswered` points to a server bug rather than a bad record, so it
// gets more tries.
export const maxRejections = 3
export const maxUnanswered = 10
