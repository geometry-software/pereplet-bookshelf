export const OTHER_DISTRICT_ID='99';
export const DISTRICTS=Object.freeze([
 {id:'new-year-event',title:'Принесу на НГ'},
 {id:'campeche',title:'Campeche'}, {id:'canasvieiras',title:'Canasvieiras'},
 {id:'centro',title:'Centro'}, {id:'ingleses',title:'Ingleses'},
 {id:'itacorubi',title:'Itacorubi'}, {id:'jurere',title:'Jurerê'},
 {id:'lagoa-da-conceicao',title:'Lagoa da Conceição'},
 {id:'morro-das-pedras',title:'Morro das Pedras'}, {id:'rio-tavares',title:'Rio Tavares'},
 {id:'santa-monica',title:'Santa Mônica'}, {id:'trindade',title:'Trindade'},
]);
export const districtTitle=(id,custom,fallback='—')=>id===OTHER_DISTRICT_ID?(custom||fallback):(DISTRICTS.find(item=>item.id===id)?.title||fallback);
export async function resolveDistrict(id){return id==='__other'?OTHER_DISTRICT_ID:id;}
