import innerCriticCards from './inner-critic-cards.json';
import selfPortraitCards from './self-portrait-cards.json';
import fearCards from './fear-cards.json';
import successCards from './success-cards.json';
import worldsCards from './worlds-cards.json';
import homeCards from './home-cards.json';
import energyCards from './energy-cards.json';
import boundariesCards from './boundaries-cards.json';
import dialogueCards from './dialogue-cards.json';
import silentCards from './silent-cards.json';
import voiceCards from './voice-cards.json';
import paletteCards from './palette-cards.json';
import memoryCards from './memory-cards.json';
import peopleCards from './people-cards.json';
import lotusCards from './lotus-cards.json';
import intimacyCards from './intimacy-cards.json';
import innerSupportCards from './inner-support-cards.json';
import archetypeCards from './archetype-cards.json';
import farewellCards from './farewell-cards.json';
export const THEMES = ["Тело и ощущения", "Желание и удовольствие", "Близость и доверие", "Границы и согласие", "Стыд и установки", "Опора и забота о себе"] as const;
const entries: [string, number][] = [
  ["Контакт",2],["Границы",3],["Желание",1],["Доверие",2],
  ["Телесность",0],["Дистанция",2],["Принятие",5],["Свобода",3],
  ["Ритм",0],["Ощущения",0],["Тепло",0],["Пауза",0],["Дыхание",0],
  ["Искра",1],["Свой темп",1],["Любопытство",1],["Вкус жизни",1],["Тишина",1],
  ["Рядом",2],["Мост",2],["Уязвимость",2],
  ["Моё пространство",3],["Выбор",3],["Да и нет",3],["Можно остановиться",3],
  ["Чужие голоса",4],["Маска",4],["Занавес",4],["Невидимые нити",4],["Можно по-своему",4],["За порогом",4],
  ["Опора",5],["Забота",5],["Достаточно",5],["Своя сторона",5],["Возвращение",5],
];
export const DECK = entries.map(([title, theme], id) => ({ id, title, theme: THEMES[theme], image: `/cards/card-${String(id + 1).padStart(2,"0")}.webp`, thumbnail: `/cards/thumb-${String(id + 1).padStart(2,"0")}.webp` }));
export type DeckId = "inner-critic" | "self-portrait" | "resources" | "people" | "archetypes" | "inner-support" | "farewell" | "intimacy" | "lotus" | "memory" | "palette" | "voice" | "silent" | "dialogue" | "boundaries" | "energy" | "worlds" | "home" | "success" | "fear";
export const RESOURCE_DECK = DECK.map((card,index)=>({...card,title:`Образ ${index+1}`}));
export const ARCHETYPE_DECK = archetypeCards;
export const INNER_SUPPORT_DECK = innerSupportCards;
const PEOPLE_BASE_CARDS = RESOURCE_DECK.filter(card=>[0,1,3,4,6,10,12,15,18,20,23,25,30,34].includes(card.id));
export const DEFAULT_DECK: DeckId = "energy";
export const DECKS = [{id:DEFAULT_DECK as DeckId,title:"Когда силы на исходе",cards:energyCards},{id:"inner-support" as DeckId,title:"Внутренняя опора",cards:INNER_SUPPORT_DECK},{id:"people" as DeckId,title:"Люди и отношения",cards:[...PEOPLE_BASE_CARDS,...peopleCards]},{id:"archetypes" as DeckId,title:"Архетипические карты",cards:ARCHETYPE_DECK},{id:"farewell" as DeckId,title:"Проститься, чтобы жить",cards:farewellCards},{id:"intimacy" as DeckId,title:"Между нами",cards:intimacyCards},{id:"lotus" as DeckId,title:"Путь лотоса",cards:lotusCards},{id:"memory" as DeckId,title:"Нить памяти",cards:memoryCards},{id:"palette" as DeckId,title:"Палитра чувств",cards:paletteCards},{id:"voice" as DeckId,title:"Голос чувств",cards:voiceCards},{id:"silent" as DeckId,title:"То, о чём молчу",cards:silentCards},{id:"dialogue" as DeckId,title:"Разговор с собой",cards:dialogueCards},{id:"boundaries" as DeckId,title:"Границы близости",cards:boundariesCards},{id:"worlds" as DeckId,title:"Между мирами",cards:worldsCards},{id:"home" as DeckId,title:"Где мой дом?",cards:homeCards},{id:"success" as DeckId,title:"Цена успеха",cards:successCards},{id:"fear" as DeckId,title:"Навстречу страху",cards:fearCards},{id:"self-portrait" as DeckId,title:"Метафорический автопортрет",cards:selfPortraitCards},{id:"inner-critic" as DeckId,title:"Внутренний критик",cards:innerCriticCards}].filter(deck=>deck.cards.length>0);
export function getDeck(id: DeckId) { return DECKS.find(deck=>deck.id===id) ?? DECKS[0]; }
export type SpreadId = "single" | "boundaries" | "window";
export type SelectionMode = "open" | "blind";
export const SPREADS: Record<SpreadId, { title: string; description: string; question: string; slots: { label: string; mode: SelectionMode }[] }> = {
  single: {
    title: "Одна карта", description: "Мягкое начало разговора и знакомство с образом.",
    question: "О чём мне сейчас хочется поговорить?",
    slots: [{ label: "С чего хочется начать?", mode: "blind" }],
  },
  boundaries: {
    title: "Хочу / не хочу / пока не знаю", description: "Пространство для исследования собственных границ и выбора.",
    question: "Что мне сейчас подходит, а что — нет?",
    slots: [{label:"Хочу",mode:"open"},{label:"Не хочу",mode:"open"},{label:"Пока не знаю",mode:"blind"}],
  },
  window: {
    title: "Четыре стороны себя", description: "Четыре вопроса по мотивам окна Джохари: две карты открыто, две вслепую.",
    question: "Что мне интересно исследовать в разговоре о себе и близости?",
    slots: [
      {label:"Что я знаю о себе и могу обсуждать с партнёром?",mode:"open"},
      {label:"Что я знаю о себе, но пока не обсуждаю?",mode:"open"},
      {label:"Что партнёр, возможно, замечает, а я пока нет?",mode:"blind"},
      {label:"Что мне ещё интересно о себе узнать?",mode:"blind"},
    ],
  },
};
