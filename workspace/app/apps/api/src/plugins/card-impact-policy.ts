export type ComponentImpactPolicy={
  boardId:string|null;
  components:readonly {id:string;label:string}[];
  unavailableMessage:string;
  promptLabel:string;
};

export const CARD_IMPACT_POLICY=Symbol('CARD_IMPACT_POLICY');
export const defaultCardImpactPolicy:ComponentImpactPolicy={boardId:null,components:[],unavailableMessage:'Classificação por componente indisponível neste quadro.',promptLabel:'projeto'};
