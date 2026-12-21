export const difficulties={
 normal:{name:'市重点起步',funds:180000,facilities:['turf','locker','kiosk'],rosterSize:14,redline:50,opponentMultiplier:1,scoreMultiplier:1},
 hard:{name:'弱旅逆袭',funds:90000,facilities:['dirt','storage'],rosterSize:12,redline:60,opponentMultiplier:1.15,scoreMultiplier:1.3},
 hell:{name:'荒地建队',funds:40000,facilities:[],rosterSize:11,redline:70,opponentMultiplier:1.30,scoreMultiplier:1.7}
} as const
export type Difficulty=keyof typeof difficulties
