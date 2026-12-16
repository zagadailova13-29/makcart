import type { DeckId } from './deck';
export type Mode = 'open' | 'closed';
export type Template = 'none' | 'window';
export type PlacedCard = {uid:string;number:number;cardId:number|null;x:number;y:number;faceUp:boolean;z:number;rotation?:number;size?:number};
export type PublicTable = {deckId:DeckId;mode:Mode;showNumbers:boolean;template:Template;deck:{uid:string;number:number;cardId:number|null}[];table:PlacedCard[]};
export type RoomState = PublicTable & {id:string;version:number;role:'host'|'guest';closed:boolean;expiresAt:number;guestToken?:string};
export type RoomAction =
 | {action:'place';uid:string;x?:number;y?:number;faceUp:boolean;layoutWidth?:number}
 | {action:'move';uid:string;x:number;y:number}
 | {action:'face';uid:string;faceUp:boolean}
 | {action:'return';uid:string}
 | {action:'rotate';uid:string}
 | {action:'size';uid:string;value:number}
 | {action:'mode';mode:Mode}
 | {action:'numbering';value:boolean}
 | {action:'template';value:Template}
 | {action:'deck';deckId:DeckId}
 | {action:'draw';faceUp:boolean;x?:number;y?:number;layoutWidth?:number}
 | {action:'all';faceUp:boolean;layoutWidth?:number}
 | {action:'shuffle'|'clear'|'close'};
