import type { FoodUnits } from '~~/shared/types'

export interface SeedFood {
  name: string
  nameUk: string
  per100: Record<string, number>
  servingG: number
  units: FoodUnits
}

function f(
  name: string,
  nameUk: string,
  base: [number, number, number, number, number],
  extras: Record<string, number>,
  servingG: number,
  units: FoodUnits = {},
): SeedFood {
  const [calories, protein, carbs, fat, fiber] = base
  return { name, nameUk, per100: { calories, protein, carbs, fat, fiber, ...extras }, servingG, units }
}

/**
 * A small built-in starter database so the app is useful immediately,
 * even before any AI lookups. Values are per 100 g, rounded from USDA data.
 */
export const SEED_FOODS: SeedFood[] = [
  f('Egg, whole, raw', 'Яйце куряче', [143, 12.6, 0.7, 9.5, 0], {
    sugar: 0.4, saturatedFat: 3.1, cholesterol: 372, sodium: 142, potassium: 138, calcium: 56, iron: 1.75,
    magnesium: 12, phosphorus: 198, zinc: 1.29, selenium: 30.7, vitaminA: 160, vitaminD: 2, vitaminE: 1.05,
    vitaminK: 0.3, thiamin: 0.04, riboflavin: 0.46, niacin: 0.08, pantothenicAcid: 1.5, vitaminB6: 0.17,
    folate: 47, vitaminB12: 0.89, choline: 294,
  }, 50, { piece: 50, cup: 243 }),

  f('Chicken breast, cooked', 'Куряче філе, готове', [165, 31, 0, 3.6, 0], {
    saturatedFat: 1, cholesterol: 85, sodium: 74, potassium: 256, magnesium: 29, phosphorus: 220, zinc: 1,
    selenium: 27, niacin: 13.7, pantothenicAcid: 0.9, vitaminB6: 0.6, vitaminB12: 0.3, choline: 85,
  }, 100, { piece: 150, cup: 140 }),

  f('White rice, cooked', 'Рис білий, варений', [130, 2.7, 28.2, 0.3, 0.4], {
    sugar: 0.1, sodium: 1, potassium: 35, magnesium: 12, iron: 0.2, manganese: 0.47, selenium: 7.5,
    thiamin: 0.02, folate: 58,
  }, 158, { cup: 158 }),

  f('Brown rice, cooked', 'Рис бурий, варений', [123, 2.7, 25.6, 1, 1.6], {
    potassium: 86, magnesium: 43, phosphorus: 103, manganese: 1.1, selenium: 5.8, niacin: 2.6, vitaminB6: 0.15, folate: 9,
  }, 195, { cup: 195 }),

  f('Oats, dry', 'Вівсяні пластівці', [389, 16.9, 66.3, 6.9, 10.6], {
    sugar: 1, saturatedFat: 1.2, iron: 4.7, magnesium: 177, phosphorus: 523, zinc: 4, manganese: 4.9, copper: 0.6,
    selenium: 28.9, thiamin: 0.76, riboflavin: 0.14, niacin: 0.96, vitaminB6: 0.12, folate: 56, pantothenicAcid: 1.3,
  }, 40, { cup: 90, tbsp: 6 }),

  f('Banana', 'Банан', [89, 1.1, 22.8, 0.3, 2.6], {
    sugar: 12.2, vitaminC: 8.7, vitaminB6: 0.37, folate: 20, potassium: 358, magnesium: 27, manganese: 0.27,
  }, 118, { piece: 118, cup: 150 }),

  f('Apple', 'Яблуко', [52, 0.3, 13.8, 0.2, 2.4], {
    sugar: 10.4, vitaminC: 4.6, potassium: 107, calcium: 6,
  }, 182, { piece: 182, cup: 125 }),

  f('Milk, 2%', 'Молоко 2%', [50, 3.3, 4.8, 2, 0], {
    sugar: 4.8, saturatedFat: 1.3, cholesterol: 8, sodium: 44, potassium: 150, calcium: 120, phosphorus: 92,
    magnesium: 11, selenium: 3.3, vitaminA: 58, vitaminD: 1.3, riboflavin: 0.2, vitaminB12: 0.5, pantothenicAcid: 0.3,
  }, 240, { cup: 240, tbsp: 15 }),

  f('Greek yogurt, plain 2%', 'Грецький йогурт 2%', [73, 10, 3.9, 1.9, 0], {
    sugar: 3.2, saturatedFat: 1.2, cholesterol: 8, sodium: 34, potassium: 141, calcium: 110, phosphorus: 135,
    magnesium: 11, selenium: 9.7, zinc: 0.5, riboflavin: 0.25, vitaminB12: 0.5, pantothenicAcid: 0.4,
  }, 170, { cup: 245, tbsp: 15 }),

  f('Whole wheat bread', 'Хліб цільнозерновий', [247, 13, 41, 3.4, 7], {
    sugar: 4.3, saturatedFat: 0.7, sodium: 400, potassium: 254, calcium: 107, iron: 2.5, magnesium: 82,
    phosphorus: 212, zinc: 1.8, selenium: 30, copper: 0.2, manganese: 2.1, thiamin: 0.4, riboflavin: 0.2,
    niacin: 4.4, vitaminB6: 0.2, folate: 42, choline: 31,
  }, 40, { piece: 40 }),

  f('Salmon, cooked', 'Лосось, готовий', [208, 22.6, 0, 12.4, 0], {
    saturatedFat: 2.5, cholesterol: 62, sodium: 61, potassium: 363, calcium: 9, iron: 0.3, magnesium: 27,
    phosphorus: 254, zinc: 0.5, selenium: 36, vitaminA: 13, vitaminD: 11, vitaminE: 1.1, vitaminB6: 0.65,
    vitaminB12: 2.8, niacin: 8.5, folate: 26, choline: 102,
  }, 150, { piece: 150 }),

  f('Tuna, canned in water', 'Тунець консервований у воді', [116, 25.5, 0, 0.8, 0], {
    saturatedFat: 0.2, cholesterol: 30, sodium: 247, potassium: 237, selenium: 65, vitaminB12: 2.2,
    niacin: 10, vitaminB6: 0.3, phosphorus: 163, magnesium: 27,
  }, 85, { piece: 85, cup: 154 }),

  f('Ground beef, 90% lean, cooked', 'Фарш яловичий 90%, готовий', [217, 26, 0, 11.8, 0], {
    saturatedFat: 4.6, cholesterol: 88, sodium: 66, potassium: 318, iron: 2.7, zinc: 6, phosphorus: 196,
    selenium: 22, vitaminB12: 2.7, niacin: 5.5, vitaminB6: 0.4, choline: 86,
  }, 100),

  f('Tofu, firm', 'Тофу, твердий', [144, 17.3, 2.8, 8.7, 2.3], {
    sugar: 0.6, saturatedFat: 1.3, sodium: 14, potassium: 237, calcium: 683, iron: 5.4, magnesium: 58,
    phosphorus: 190, zinc: 1.6, selenium: 17, folate: 19,
  }, 100, { piece: 85 }),

  f('Lentils, cooked', 'Сочевиця, варена', [116, 9, 20.1, 0.4, 7.9], {
    sugar: 1.8, sodium: 2, potassium: 369, calcium: 19, iron: 3.3, magnesium: 36, phosphorus: 180, zinc: 1.3,
    copper: 0.25, manganese: 0.5, thiamin: 0.17, pantothenicAcid: 0.6, vitaminB6: 0.18, folate: 181,
  }, 198, { cup: 198 }),

  f('Chickpeas, cooked', 'Нут, варений', [164, 8.9, 27.4, 2.6, 7.6], {
    sugar: 4.8, sodium: 7, potassium: 291, calcium: 49, iron: 2.9, magnesium: 48, phosphorus: 168, zinc: 1.5,
    copper: 0.35, manganese: 0.85, thiamin: 0.12, vitaminB6: 0.14, folate: 172,
  }, 164, { cup: 164 }),

  f('Black beans, cooked', 'Квасоля чорна, варена', [132, 8.9, 23.7, 0.5, 8.7], {
    sugar: 0.3, sodium: 1, potassium: 355, calcium: 27, iron: 2.1, magnesium: 70, phosphorus: 140, zinc: 1.1,
    copper: 0.21, manganese: 0.48, folate: 149,
  }, 172, { cup: 172 }),

  f('Almonds', 'Мигдаль', [579, 21.2, 21.6, 49.9, 12.5], {
    sugar: 4.4, saturatedFat: 3.8, sodium: 1, potassium: 733, calcium: 269, iron: 3.7, magnesium: 270,
    phosphorus: 481, zinc: 3.1, copper: 1.03, manganese: 2.2, selenium: 4, vitaminE: 25.6, riboflavin: 1.14,
    niacin: 3.6, vitaminB6: 0.14,
  }, 28, { piece: 1.2, cup: 143 }),

  f('Walnuts', 'Волоський горіх', [654, 15.2, 13.7, 65.2, 6.7], {
    sugar: 2.6, saturatedFat: 6.1, sodium: 2, potassium: 441, calcium: 98, iron: 2.9, magnesium: 158,
    phosphorus: 346, zinc: 3.1, copper: 1.6, manganese: 3.4, selenium: 4.9, vitaminB6: 0.54, folate: 98,
  }, 28, { piece: 5, cup: 117 }),

  f('Peanut butter', 'Арахісова паста', [588, 25, 20, 50, 6], {
    sugar: 9, saturatedFat: 10.3, sodium: 17, potassium: 649, calcium: 43, iron: 1.9, magnesium: 168,
    phosphorus: 335, zinc: 2.5, copper: 0.58, manganese: 1.7, vitaminE: 9.1, niacin: 13.7, vitaminB6: 0.44, folate: 92,
  }, 32, { tbsp: 16, cup: 258 }),

  f('Olive oil', 'Оливкова олія', [884, 0, 0, 100, 0], {
    saturatedFat: 13.8, vitaminE: 14.4, vitaminK: 60.3,
  }, 14, { tbsp: 14, cup: 216 }),

  f('Avocado', 'Авокадо', [160, 2, 8.5, 14.7, 6.7], {
    sugar: 0.7, saturatedFat: 2.1, sodium: 7, potassium: 485, calcium: 12, iron: 0.6, magnesium: 29,
    phosphorus: 52, zinc: 0.6, vitaminC: 10, vitaminE: 2, vitaminK: 21, riboflavin: 0.13, niacin: 1.7,
    pantothenicAcid: 1.4, vitaminB6: 0.26, folate: 81,
  }, 150, { piece: 150, cup: 150 }),

  f('Broccoli, cooked', 'Броколі, варена', [35, 2.4, 7.2, 0.4, 3.3], {
    sugar: 1.4, sodium: 41, potassium: 293, calcium: 40, iron: 0.7, magnesium: 21, phosphorus: 67, zinc: 0.45,
    vitaminA: 77, vitaminC: 64.9, vitaminE: 1.5, vitaminK: 141, thiamin: 0.06, riboflavin: 0.12, niacin: 0.55,
    pantothenicAcid: 0.6, vitaminB6: 0.2, folate: 108,
  }, 156, { cup: 156 }),

  f('Spinach, raw', 'Шпинат', [23, 2.9, 3.6, 0.4, 2.2], {
    sugar: 0.4, sodium: 79, potassium: 558, calcium: 99, iron: 2.7, magnesium: 79, phosphorus: 49, zinc: 0.53,
    copper: 0.13, manganese: 0.9, vitaminA: 469, vitaminC: 28, vitaminE: 2, vitaminK: 483, thiamin: 0.08,
    riboflavin: 0.19, niacin: 0.72, vitaminB6: 0.2, folate: 194, choline: 19,
  }, 30, { cup: 30 }),

  f('Carrot, raw', 'Морква', [41, 0.9, 9.6, 0.2, 2.8], {
    sugar: 4.7, sodium: 69, potassium: 320, calcium: 33, iron: 0.3, magnesium: 12, vitaminA: 835, vitaminC: 5.9,
    vitaminE: 0.66, vitaminK: 13.2, vitaminB6: 0.14, folate: 19,
  }, 61, { piece: 61, cup: 128 }),

  f('Tomato, raw', 'Помідор', [18, 0.9, 3.9, 0.2, 1.2], {
    sugar: 2.6, sodium: 5, potassium: 237, calcium: 10, magnesium: 11, vitaminA: 42, vitaminC: 13.7,
    vitaminE: 0.54, vitaminK: 7.9, vitaminB6: 0.08, folate: 15,
  }, 123, { piece: 123, cup: 180 }),

  f('Potato, boiled', 'Картопля, варена', [87, 1.9, 20.1, 0.1, 1.8], {
    sugar: 0.9, sodium: 4, potassium: 379, magnesium: 22, phosphorus: 44, vitaminC: 13, niacin: 1.4,
    vitaminB6: 0.3, folate: 9,
  }, 173, { piece: 173, cup: 156 }),

  f('Sweet potato, baked', 'Батат, запечений', [90, 2, 20.7, 0.2, 3.3], {
    sugar: 6.5, sodium: 36, potassium: 475, calcium: 38, magnesium: 27, phosphorus: 54, vitaminA: 961,
    vitaminC: 19.6, vitaminE: 0.71, niacin: 1.5, vitaminB6: 0.29, folate: 6,
  }, 114, { piece: 114, cup: 200 }),

  f('Pasta, cooked', 'Паста, варена', [158, 5.8, 30.9, 0.9, 1.8], {
    sugar: 0.6, sodium: 1, potassium: 44, magnesium: 18, phosphorus: 58, selenium: 26, manganese: 0.32,
    thiamin: 0.2, riboflavin: 0.14, niacin: 1.7, folate: 7,
  }, 140, { cup: 140 }),

  f('Quinoa, cooked', 'Кіноа, варена', [120, 4.4, 21.3, 1.9, 2.8], {
    sugar: 0.9, sodium: 7, potassium: 172, calcium: 17, iron: 1.5, magnesium: 64, phosphorus: 152, zinc: 1.1,
    copper: 0.19, manganese: 0.62, selenium: 2.8, thiamin: 0.1, riboflavin: 0.11, vitaminB6: 0.12, folate: 42,
  }, 185, { cup: 185 }),

  f('Shrimp, cooked', 'Креветки, варені', [99, 24, 0.2, 0.3, 0], {
    cholesterol: 189, sodium: 111, potassium: 259, calcium: 70, magnesium: 39, phosphorus: 237, zinc: 1.6,
    selenium: 40, vitaminB12: 1.4, choline: 135,
  }, 85, { piece: 8, cup: 145 }),

  f('Cod, cooked', 'Тріска, готова', [105, 23, 0, 0.9, 0], {
    cholesterol: 55, sodium: 78, potassium: 413, calcium: 16, magnesium: 32, phosphorus: 203, selenium: 38,
    niacin: 2.5, vitaminB6: 0.25, vitaminB12: 0.9, choline: 75,
  }, 100),

  f('Orange', 'Апельсин', [47, 0.9, 11.8, 0.1, 2.4], {
    sugar: 9.4, potassium: 181, calcium: 40, magnesium: 10, vitaminC: 53.2, thiamin: 0.1, folate: 30,
  }, 140, { piece: 140, cup: 180 }),

  f('Strawberries', 'Полуниця', [32, 0.7, 7.7, 0.3, 2], {
    sugar: 4.9, potassium: 153, calcium: 16, magnesium: 13, vitaminC: 58.8, vitaminE: 0.29, vitaminK: 2.2,
    manganese: 0.39, folate: 24,
  }, 150, { piece: 12, cup: 152 }),

  f('Blueberries', 'Чорниця', [57, 0.7, 14.5, 0.3, 2.4], {
    sugar: 10, potassium: 77, calcium: 6, vitaminC: 9.7, vitaminE: 0.57, vitaminK: 19.3, manganese: 0.34, folate: 6,
  }, 100, { cup: 148 }),

  f('Dark chocolate, 70%', 'Чорний шоколад 70%', [598, 7.8, 45.9, 42.6, 10.9], {
    sugar: 24, saturatedFat: 24.5, sodium: 20, potassium: 715, calcium: 73, iron: 11.9, magnesium: 228,
    phosphorus: 308, zinc: 3.3, copper: 1.8, manganese: 1.9, vitaminE: 0.6, riboflavin: 0.08, niacin: 0.7, folate: 12,
  }, 20, { piece: 10 }),

  f('Honey', 'Мед', [304, 0.3, 82.4, 0, 0.2], {
    sugar: 82.1, sodium: 4, potassium: 52, calcium: 6, vitaminC: 0.5,
  }, 21, { tbsp: 21 }),

  f('Coffee, black', 'Кава чорна', [2, 0.1, 0, 0, 0], {
    potassium: 49, magnesium: 3, niacin: 0.2,
  }, 240, { cup: 240, tbsp: 15 }),

  f('Soy sauce', 'Соєвий соус', [53, 8.1, 4.9, 0.6, 0.8], {
    sugar: 0.4, sodium: 5493, potassium: 435, calcium: 33, iron: 1.5, magnesium: 74, phosphorus: 166, zinc: 0.9,
    riboflavin: 0.17, niacin: 2.2, folate: 14,
  }, 15, { tbsp: 18, tsp: 6 }),

  f('Butter', 'Масло вершкове', [717, 0.9, 0.1, 81.1, 0], {
    saturatedFat: 51.4, cholesterol: 215, sodium: 11, potassium: 24, calcium: 24, vitaminA: 684, vitaminE: 2.3,
    vitaminK: 7,
  }, 14, { tbsp: 14, tsp: 5 }),

  f('Cheddar cheese', 'Сир чеддер', [403, 24.9, 1.3, 33.1, 0], {
    sugar: 0.5, saturatedFat: 21, cholesterol: 105, sodium: 621, potassium: 98, calcium: 721, iron: 0.7,
    magnesium: 28, phosphorus: 512, zinc: 3.1, selenium: 28.9, vitaminA: 265, vitaminE: 0.7, vitaminK: 2.4,
    riboflavin: 0.43, vitaminB12: 0.8, choline: 16, folate: 18,
  }, 28, { piece: 28, cup: 113 }),

  f('Cottage cheese, 2%', 'Сир кисломолочний 2%', [84, 11, 4.3, 2.3, 0], {
    sugar: 4.1, saturatedFat: 1.4, cholesterol: 9, sodium: 321, potassium: 104, calcium: 103, phosphorus: 159,
    magnesium: 8, selenium: 9, vitaminA: 37, riboflavin: 0.17, vitaminB12: 0.4,
  }, 113, { cup: 226 }),

  f('Whey protein powder', 'Сироватковий протеїн', [400, 80, 8, 6, 0], {
    sugar: 5, saturatedFat: 3.5, cholesterol: 50, sodium: 300, potassium: 500, calcium: 400, iron: 2,
    magnesium: 40, phosphorus: 300, zinc: 2, vitaminA: 60, vitaminC: 1, vitaminE: 1, thiamin: 0.2,
    riboflavin: 0.8, niacin: 2, pantothenicAcid: 3, vitaminB6: 0.4, vitaminB12: 1, folate: 20,
  }, 30, { piece: 30 }),

  f('Hummus', 'Хумус', [166, 7.9, 14.3, 9.6, 6], {
    sugar: 0.3, saturatedFat: 1.4, sodium: 379, potassium: 228, calcium: 38, iron: 2.4, magnesium: 71,
    phosphorus: 181, zinc: 1.6, vitaminC: 1.5, vitaminE: 0.4, vitaminK: 5, thiamin: 0.18, vitaminB6: 0.2, folate: 83,
  }, 30, { tbsp: 15, cup: 246 }),

  f('Kefir, 2.5%', 'Кефір 2.5%', [52, 3.3, 4.7, 2.5, 0], {
    sugar: 4.7, saturatedFat: 1.5, cholesterol: 10, sodium: 40, potassium: 150, calcium: 120, phosphorus: 95,
    vitaminA: 35, vitaminD: 1, riboflavin: 0.17, vitaminB12: 0.4,
  }, 240, { cup: 240, tbsp: 15 }),

  f('Buckwheat, cooked', 'Гречка, варена', [92, 3.4, 19.9, 0.6, 2.7], {
    sugar: 0.9, sodium: 4, potassium: 88, calcium: 7, iron: 0.8, magnesium: 51, phosphorus: 70, zinc: 0.6,
    copper: 0.15, manganese: 0.4, thiamin: 0.1, riboflavin: 0.04, niacin: 1.2, vitaminB6: 0.08, folate: 14,
  }, 168, { cup: 168 }),

  f('Sauerkraut', 'Капуста квашена', [19, 0.9, 4.3, 0.1, 2.9], {
    sugar: 1.8, sodium: 661, potassium: 170, calcium: 30, iron: 1.5, magnesium: 13, vitaminA: 1, vitaminC: 15,
    vitaminE: 0.1, vitaminK: 13, folate: 24,
  }, 75, { cup: 142 }),

  f('Beetroot, cooked', 'Буряк, варений', [44, 1.7, 10, 0.2, 2], {
    sugar: 7.9, sodium: 77, potassium: 305, calcium: 16, iron: 0.8, magnesium: 23, phosphorus: 38, zinc: 0.35,
    copper: 0.07, manganese: 0.33, vitaminC: 3.6, folate: 80,
  }, 85, { cup: 136 }),

  f('Cucumber', 'Огірок', [15, 0.7, 3.6, 0.1, 0.5], {
    sugar: 1.7, sodium: 2, potassium: 147, calcium: 16, magnesium: 13, vitaminA: 5, vitaminC: 2.8,
    vitaminK: 16.4, folate: 7,
  }, 100, { piece: 100, cup: 104 }),

  f('Bell pepper, red', 'Перець болгарський червоний', [31, 1, 6, 0.3, 2.1], {
    sugar: 4.2, sodium: 4, potassium: 211, calcium: 7, iron: 0.4, magnesium: 12, vitaminA: 157, vitaminC: 127.7,
    vitaminE: 1.6, vitaminK: 4.9, vitaminB6: 0.29, folate: 46,
  }, 100, { piece: 150, cup: 149 }),

  f('Pizza margherita', 'Піца Маргарита', [266, 11, 33, 10, 2.3], {
    sugar: 3.6, saturatedFat: 4.5, cholesterol: 18, sodium: 598, potassium: 172, calcium: 188, iron: 2.3,
    magnesium: 22, phosphorus: 188, zinc: 1.3, selenium: 15, vitaminA: 84, vitaminC: 1.4, niacin: 2, folate: 43,
  }, 100, { piece: 100 }),
]
