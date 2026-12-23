import type {Player,Grade,Stats} from '../data/players'
import type {HeroineId,BondLevel} from '../data/heroines'
import type {Difficulty} from '../data/difficulties'
import type {FormationId} from '../data/formations'
import type {MatchTier} from '../data/rivals'
export type {Player,Grade,Stats,Position,Quality,Stat} from '../data/players'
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
export interface Legacy {funds:number;gene:Stats;unlockedCGs:string[];badges:string[];unlockedEndings:string[]}
export interface GameState {
 leagueBook?:import('./league').LeagueBook
 inventory:Record<string,number>
 // A null team marks a manual selection invalidated by a departure until the next trip.
 expedition:{cleared:number;runs:number;partyIds?:string[] | null}
 scheduledPractices:Array<{year:Grade;week:number;rivalId:string}>
 hiredCoachIds:string[];activeCoachId:string;nationalSemifinal?:boolean
 version:string;difficulty:Difficulty;schoolName:string;year:Grade;week:number;actionPoints:number;funds:number;trainingPoints:number;reputation:number
 activeView:'galgame'|'campus';selectedHeroineId:HeroineId;formation:FormationId;lineupIds:string[];benchIds:string[];roster:Player[]
 facilities:PlacedFacility[];sponsors:SponsorContract[];consumables:Record<string,number>;heroines:Record<HeroineId,HeroineState>
 leagueState:SchoolLeagueState;cupBrackets:CupBracketState;pendingMatch:ScheduledMatch|null;pendingRecruit:RecruitOffer|null
 clearedRivalIds:string[];unlockedEndings:string[];unlockedCGs:string[];trophies:MatchTier[];leaguePodium:boolean;graduationChoice:HeroineId|null
 completed:boolean;playedThisWeek:boolean;badges:string[];graduationScore:number;legacy:Legacy|null;endings:{competitive:string;emotional:string}|null
}
