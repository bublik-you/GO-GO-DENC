import {
  Building2, Gift, Landmark, PiggyBank, ReceiptText, ShieldCheck, ShoppingBag, TrendingUp, Trophy, Wallet,
  type LucideIcon,
} from "lucide-react";
import type { TopicId } from "./lessons";

export type Point = { x: number; y: number };
export type CityLocationId = TopicId | "bonus" | "achievement";
type BuildingStyle = "house" | "store" | "tower" | "office" | "civic" | "vault" | "gift" | "monument";

export type CityLocation = {
  id: CityLocationId;
  topic?: TopicId;
  name: string;
  sign: string;
  description: string;
  position: Point;
  width: number;
  height: number;
  style: BuildingStyle;
  walls: string;
  side: string;
  roof: string;
  icon: LucideIcon;
};

export const citySize = { width: 1240, height: 770 };
export const cityCenter = { x: citySize.width / 2, y: citySize.height / 2 };
export const cityPlaza = { x: 406, y: 482 };

export const cityLocations: Record<CityLocationId, CityLocation> = {
  budget: {
    id: "budget", topic: "budget", name: "Дом бюджета", sign: "Дом бюджета",
    description: "Доходы и расходы, обязательные и необязательные траты и планирование покупок.",
    position: { x: 204, y: 302 }, width: 146, height: 105, style: "house",
    walls: "#f4efcd", side: "#abb985", roof: "#80a946", icon: Wallet,
  },
  habits: {
    id: "habits", topic: "habits", name: "Магазин финансовых привычек", sign: "Магазин привычек",
    description: "Спонтанные покупки, сравнение цен и простые способы заранее распределить расходы.",
    position: { x: 412, y: 313 }, width: 158, height: 103, style: "store",
    walls: "#f6e7bd", side: "#d8ae70", roof: "#c97656", icon: ShoppingBag,
  },
  savings: {
    id: "savings", topic: "savings", name: "Дом накоплений", sign: "Дом накоплений",
    description: "Финансовые цели, резервный фонд, регулярные накопления, проценты и инфляция.",
    position: { x: 231, y: 625 }, width: 146, height: 97, style: "house",
    walls: "#ddf0d7", side: "#82aa90", roof: "#6c9c7c", icon: PiggyBank,
  },
  banking: {
    id: "banking", topic: "banking", name: "Банк", sign: "Банк",
    description: "Карты, вклады, комиссии и сравнение условий банковских продуктов.",
    position: { x: 686, y: 293 }, width: 145, height: 129, style: "office",
    walls: "#d8e7e3", side: "#87a4a3", roof: "#a4bfba", icon: Landmark,
  },
  credit: {
    id: "credit", topic: "credit", name: "Кредитный центр", sign: "Кредитный центр",
    description: "Платежи по кредиту, процентная ставка, переплата и нагрузка на бюджет.",
    position: { x: 873, y: 314 }, width: 145, height: 102, style: "office",
    walls: "#f5e4b6", side: "#c69e60", roof: "#d3a052", icon: Building2,
  },
  investing: {
    id: "investing", topic: "investing", name: "Биржа WIND", sign: "Биржа WIND",
    description: "Здесь появится учебный симулятор с вымышленными компаниями, акциями, облигациями и примерами диверсификации.",
    position: { x: 1064, y: 293 }, width: 145, height: 160, style: "tower",
    walls: "#7d9b75", side: "#476955", roof: "#537957", icon: TrendingUp,
  },
  taxes: {
    id: "taxes", topic: "taxes", name: "Налоговая служба", sign: "Налоговая",
    description: "Основные виды налогов, налоги с доходов, вычеты и условия для самозанятых.",
    position: { x: 680, y: 619 }, width: 148, height: 105, style: "civic",
    walls: "#f3dfc4", side: "#bb9f87", roof: "#c18468", icon: ReceiptText,
  },
  security: {
    id: "security", topic: "security", name: "Центр финансовой безопасности", sign: "Центр защиты",
    description: "Фишинг, подозрительные ссылки, безопасность карт и защита персональных данных.",
    position: { x: 887, y: 627 }, width: 167, height: 119, style: "vault",
    walls: "#82978a", side: "#536c62", roof: "#586e62", icon: ShieldCheck,
  },
  bonus: {
    id: "bonus", name: "Бонусный киоск", sign: "Бонусный киоск",
    description: "Здесь появится дополнительное задание с отдельной наградой.",
    position: { x: 444, y: 621 }, width: 100, height: 69, style: "gift",
    walls: "#ffe6a6", side: "#d7a966", roof: "#cf7652", icon: Gift,
  },
  achievement: {
    id: "achievement", name: "Аллея достижений", sign: "Достижения",
    description: "Таблички на аллее отмечают навыки, которые ты освоил.",
    position: { x: 1082, y: 622 }, width: 117, height: 81, style: "monument",
    walls: "#eeeba9", side: "#b7b579", roof: "#88a562", icon: Trophy,
  },
};

export const locations = Object.values(cityLocations);

export function readCityLocation(value: unknown): CityLocationId | null {
  return typeof value === "string" && locations.some(({ id }) => id === value) ? value as CityLocationId : null;
}

export function entrance(id: CityLocationId | null): Point {
  if (id === null) return cityPlaza;
  const { position } = cityLocations[id];
  return { x: position.x, y: position.y + 23 };
}

export function walkRoute(from: Point, to: Point) {
  const sidewalk = ({ y }: Point) => y < 400 ? 366 : y < 510 ? 470 : 687;
  const first = sidewalk(from);
  const last = sidewalk(to);
  const route = [from, { x: from.x, y: first }];
  if (first !== last) route.push({ x: 534, y: first }, { x: 534, y: last });
  return [...route, { x: to.x, y: last }, to];
}
