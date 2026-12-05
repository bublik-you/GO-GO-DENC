import data from "./data/fincult.json";
import type { CurriculumTopic } from "./types";

export type FincultMaterial = {
  slug: string;
  title: string;
  topics: readonly CurriculumTopic[];
  url: string;
};

function materials(rows: (string | string[])[][], route: "article" | "articles"): FincultMaterial[] {
  return rows.map(([slug, title, topics]) => ({
    slug: String(slug), title: String(title), topics: topics as CurriculumTopic[],
    url: `https://fincult.info/${route}/${slug}/`,
  }));
}

export const fincultArticles = materials(data.articles, "article");
export const fincultSections = materials(data.sections, "articles");
const bySlug = new Map(fincultArticles.map((article) => [article.slug, article]));

const firstPlan = "moy-pervyy-finansovyy-plan-kak-podrostku-nakopit-na-mechtu";
const household = "sposoby-optimizatsii-semeynogo-byudzheta";
const habits = "10-finansovykh-privychek-dlya-novogo-goda";
const inflation = "chto-takoe-inflyatsiya-i-otkuda-ona-beretsya";
const localPrices = "inflyatsiya-ofitsialnaya-i-lichnaya";
const reserve = "finansovaya-podushka-bezopasnosti-chto-eto-takoe-i-zachem-ona-nuzhna";
const card = "kak-ustroena-bankovskaya-karta1";
const childCard = "bankovskie-karty-dlya-detey";
const savingsAccount = "nakopitelnyy-schet-chto-eto-takoe-i-chem-on-otlichaetsya-ot-vklada";
const cost = "polnaya-stoimost-kredita-psk-chto-eto-takoe-i-kak-ee-rasschityvayut";
const history = "kreditnaya-istoriya";
const debt = "chto-takoe-pokazatel-dolgovoy-nagruzki";
const risk = "finansovye-riski-pochemu-vazhno-imet-zapasnoy-plan-i-finansovye-rezervy";
const tax = "nalogoviy-vychet";
const phishing = "fishing-chto-eto-takoe-i-kak-ot-nego-zashchititsya";
const cardFraud = "moshennichestvo-s-bankovskimi-kartami-online";
const device = "kak-zashchitit-svoi-gadzhety-ot-moshennikov";

const readingByTopic: Record<CurriculumTopic, readonly string[]> = {
  budget: [firstPlan, household, "finansovyy-plan-semi"],
  habits: [habits, household, firstPlan],
  savings: [firstPlan, reserve, inflation],
  banking: [childCard, card, savingsAccount],
  credit: [cost, debt, history],
  investing: [risk, inflation, "gde-uchitsya-investirovat"],
  taxes: [tax, "nalogovye-vychety-za-obuchenie-lechenie-i-sport"],
  security: [phishing, cardFraud, device],
};

const readingByConcept: Record<string, readonly string[]> = {
  budget: [household, firstPlan], cashflow: [household], priority: [firstPlan], opportunity: [household],
  impulse: [habits], mental: [habits], anchor: [habits], planning: [firstPlan, habits], saving: [firstPlan, savingsAccount],
  reserve: [reserve], inflation: [inflation, localPrices], purchasing: [localPrices], real: [inflation], shocks: [inflation],
  account: [card, childCard], deposit: [savingsAccount], liquidity: [savingsAccount, reserve], credentials: [cardFraud, phishing],
  "loan-cost": [cost], debt: [debt, history], amortization: [cost], fee: [card, cost], rate: [savingsAccount, cost],
  risk: [risk], diversify: [risk], tax: [tax], deduction: [tax, "nalogovye-vychety-za-obuchenie-lechenie-i-sport"],
  phishing: [phishing, cardFraud], verify: [phishing], recovery: ["chto-delat-esli-s-bankovskoy-karty-ukrali-dengi"], device: [device],
};

const readingByExercise: Record<string, string> = {
  "article-plan-weekly": firstPlan,
  "article-personal-basket": localPrices,
  "article-card-vs-account": card,
  "article-verify-message": phishing,
};

export function fincultReadings(topic?: CurriculumTopic, concepts: readonly string[] = [], exerciseId?: string) {
  const sources = [exerciseId ? readingByExercise[exerciseId] : undefined,
    ...concepts.flatMap((id) => readingByConcept[id] ?? []), ...(topic ? readingByTopic[topic] : [])];
  return [...new Set(sources)].flatMap((slug) => {
    const article = slug && bySlug.get(slug);
    return article ? [article] : [];
  }).slice(0, 3);
}
