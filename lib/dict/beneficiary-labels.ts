import type { Locale } from '../i18n';
const copy = {
 en: {self:['Where are you located?','How will you receive the money?'],other:['Where are they located?','How will they receive the money?'],org:['Where is the organization located?','How will the organization receive the money?'],none:['Where is the beneficiary located?','How will the money be received?']},
 fr: {self:['Où êtes-vous situé ?','Comment recevrez-vous l’argent ?'],other:['Où se trouvent les bénéficiaires ?','Comment recevront-ils l’argent ?'],org:['Où se trouve l’organisation ?','Comment l’organisation recevra-t-elle l’argent ?'],none:['Où se trouve le bénéficiaire ?','Comment l’argent sera-t-il reçu ?']},
 ht: {self:['Ki kote ou ye?','Kijan ou pral resevwa lajan an?'],other:['Ki kote yo ye?','Kijan yo pral resevwa lajan an?'],org:['Ki kote òganizasyon an ye?','Kijan òganizasyon an pral resevwa lajan an?'],none:['Ki kote moun k ap jwenn èd la ye?','Kijan lajan an pral resevwa?']},
 es: {self:['¿Dónde estás ubicado?','¿Cómo recibirás el dinero?'],other:['¿Dónde están ubicados?','¿Cómo recibirán el dinero?'],org:['¿Dónde está ubicada la organización?','¿Cómo recibirá el dinero la organización?'],none:['¿Dónde está ubicado el beneficiario?','¿Cómo se recibirá el dinero?']},
};
export function beneficiaryLabels(locale:Locale,type:string){const key=type==='self'||type==='org'||type==='other'?type:'none';const [country,receive]=copy[locale][key];return {country,receive};}
