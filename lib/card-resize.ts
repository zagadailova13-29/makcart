export const MIN_CARD_SIZE=.5,MAX_CARD_SIZE=3;
export function resizeFromPointer(startSize:number,dx:number,dy:number,scale:number,maxSize=MAX_CARD_SIZE){
 const delta=(dx*154+dy*220)/(scale*(154*154+220*220));
 return Math.round(Math.max(MIN_CARD_SIZE,Math.min(MAX_CARD_SIZE,maxSize,startSize+delta))*100)/100;
}
