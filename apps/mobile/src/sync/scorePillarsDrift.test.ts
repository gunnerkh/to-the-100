import type { PillarId } from '@tothe100/core-scoring'
import { scoreSnapshotPillars, type ScoreSnapshotPillar } from '@tothe100/platform-storage'
import { scorePillarWireIds, type ScorePillarWireId } from '@tothe100/platform-sync'
import { focusPillars } from './weeklySync'

// RF-23 drift guard: the 11 pillar ids that key `score_snapshots.pillar_fractions` live in core-scoring (`PillarId`, what
// the writer stores), platform-storage (the save check) and platform-sync (the pull check, mirroring the server's
// `private.pillar_ids()`). A pillar added in one place only would make the writer's save throw or a pull drop the row.

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

const storageMatchesCore: Same<ScoreSnapshotPillar, PillarId> = true
const wireMatchesCore: Same<ScorePillarWireId, PillarId> = true

describe('score pillar ids (RF-23)', () => {
  it('are the same 11 ids in core-scoring, platform-storage, platform-sync and the focus pillars', () => {
    expect(storageMatchesCore && wireMatchesCore).toBe(true)
    expect([...scoreSnapshotPillars]).toEqual([...scorePillarWireIds])
    expect([...scorePillarWireIds].sort()).toEqual([...focusPillars].sort())
    expect(scorePillarWireIds).toHaveLength(11)
  })
})
