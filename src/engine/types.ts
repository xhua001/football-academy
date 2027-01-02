import type {Player,Grade,Stats,Stat,Position,Quality} from '../data/players'
import type {HeroineId,BondLevel} from '../data/heroines'
import type {Difficulty} from '../data/difficulties'
import type {ClubIdentity} from '../data/clubIdentity'
import type {FormationId} from '../data/formations'
import type {MatchTier} from '../data/rivals'
export type {Player,Grade,Stats,Position,Quality,Stat,AwakeningId} from '../data/players'
export type {PlayerTraits} from '../data/traits'
export type {CoachDefinition,CoachSpecialty} from '../data/coaches'
export type {HeroineId,Difficulty,FormationId,MatchTier}
export type Rng=()=>number
export type CupTier=Exclude<MatchTier,'practice'|'school_league'>
export interface PlacedFacility {id:string;facilityId:string;x:number;y:number;level:Grade}
export interface SponsorContract {sponsorId:string;satisfaction:number}
export interface HeroineState {id:HeroineId;affection:number;bondLevel:BondLevel;completedEvents:string[];unlockedCG:boolean}
export interface ScheduledMatch {id:string;rivalId:string;tier:MatchTier;year:number;week:number;round:number}
export interface RecruitOffer {tier:Exclude<MatchTier,'practice'>;rivalId:string;candidates:Player[]}
export interface Standing {id:string;points:number;goalsFor:number;goalsAgainst:number;played:number}
export interface SchoolLeagueState {standings:Standing[];fixtures:[string,string][][];rank:number|null}
export interface Bracket {rounds:string[][]; champion:string|null}
export type CupBracketState=Record<CupTier,Bracket|null>
export interface Legacy {funds:number;gene:Stats;unlockedCGs:string[];badges:string[];unlockedEndings:string[];alumniWall?:AlumniEntry[]}
export interface MatchRoles {captainId?:string;penaltyTakerId?:string;setPieceTakerId?:string}
export interface ActiveCampusEvent {eventId:string;year:Grade;week:number}
export interface EventTracker {lastEventWeek:number;recentIds:string[];resolvedCount:number}
export interface MissionState {yearlyWins:number;yearlyExamPassed:boolean;claimedIds:string[]}
export interface CampTracker {completedWindows:string[]}
export interface RivalIntel {year:Grade;formation:FormationId;counterMentality:'attack'|'balanced'|'defend';weakStat:Stat;topPlayers:string[]}
export interface RivalRecord {wins:number;draws:number;losses:number;gf:number;ga:number}
export interface PlayerSeasonStat {playerId:string;name:string;position:Position;appearances:number;goals:number;assists:number;saves:number;ratingSum:number}
export interface AwardWinner {playerId:string;name:string;position:Position;value:string}
export interface YearlyAwardRecord {year:Grade;goldenBoot?:AwardWinner;assistKing?:AwardWinner;goldenGlove?:AwardWinner;mvp?:AwardWinner}
export interface AlumniEntry {id:string;name:string;jerseyNumber?:number;position:Position;quality:Quality;overall:number;graduatedYear:Grade;specialtyStat:Stat;honor:string}
export interface ClubCultureState {fans:number;heat:number;lastActivityWeek:number;lastAlumniWeek:number;alumniWall:AlumniEntry[]}
export interface AlbumMemory {id:string;year:Grade;week:number;title:string;detail:string;category:'trophy'|'match'|'bond'|'award'|'cup'|'farewell'}
export interface LineupPreset {slot:0|1|2;name:string;formation:FormationId;lineupIds:string[];benchIds:string[];matchRoles?:MatchRoles}
export interface ScoutOffer {
 tier:import('../data/scouting').ScoutTierId
 targetPosition:import('../data/scouting').ScoutTargetPosition
 candidates:Player[]
}
export interface FreshmanDraftState {
 year:2|3
 expiresWeek:number
 candidates:Player[]
 defaultEnrolledIds:string[]
}
export interface CoachProgress {level:1|2|3|4|5;exp:number}
export interface GameState {
 pendingFreshmanDraft?:FreshmanDraftState|null
 coachProgress?:Record<string,CoachProgress>
 activePerks?:string[]
 challengeModifiers?:string[]
 freeScoutUsed?:boolean
 leagueBook?:import('./league').LeagueBook
 inventory:Record<string,number>
 discoveredItems?:string[]
 claimedItemMilestones?:number[]
 matchRoles?:MatchRoles
 chemistryPairs?:Record<string,number>
 activeCampusEvent?:ActiveCampusEvent|null
 eventTracker?:EventTracker
 missionState?:MissionState
 pendingScoutOffer?:ScoutOffer|null
 campTracker?:CampTracker
 rivalIntel?:Record<string,RivalIntel>
 rivalRecords?:Record<string,RivalRecord>
 seasonStats?:Record<string,PlayerSeasonStat>
 awardHistory?:YearlyAwardRecord[]
 clubCulture?:ClubCultureState
 clubIdentity?:ClubIdentity
 youthAlbum?:AlbumMemory[]
 lastPepTalkWeek?:number
 lastMinigameWeek?:number
 onboardingDismissed?:boolean
 onboardingBonusClaimed?:boolean
 lineupPresets?:Array<LineupPreset|null>
 miniCupCompleted?:string[]
 // A null team marks a manual selection invalidated by a departure until the next trip.
 expedition:{cleared:number;runs:number;partyIds?:string[] | null;towerBest?:number}
 scheduledPractices:Array<{year:Grade;week:number;rivalId:string}>
 hiredCoachIds:string[];activeCoachId:string;nationalSemifinal?:boolean
 version:string;difficulty:Difficulty;schoolName:string;year:Grade;week:number;actionPoints:number;funds:number;trainingPoints:number;reputation:number
 activeView:'galgame'|'campus';selectedHeroineId:HeroineId;formation:FormationId;lineupIds:string[];benchIds:string[];roster:Player[]
 facilities:PlacedFacility[];sponsors:SponsorContract[];consumables:Record<string,number>;heroines:Record<HeroineId,HeroineState>
 leagueState:SchoolLeagueState;cupBrackets:CupBracketState;pendingMatch:ScheduledMatch|null;pendingRecruit:RecruitOffer|null
 clearedRivalIds:string[];unlockedEndings:string[];unlockedCGs:string[];trophies:MatchTier[];leaguePodium:boolean;graduationChoice:HeroineId|null
 completed:boolean;playedThisWeek:boolean;badges:string[];graduationScore:number;legacy:Legacy|null;endings:{competitive:string;emotional:string}|null
}
