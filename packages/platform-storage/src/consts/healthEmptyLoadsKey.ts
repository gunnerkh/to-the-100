/** `sync_state` key of a count that older versions kept (RF-113 12). Nothing writes it now; the health erase still removes it. */
export const healthEmptyLoadsKey = 'scoreSnapshots.healthEmptyLoads'
