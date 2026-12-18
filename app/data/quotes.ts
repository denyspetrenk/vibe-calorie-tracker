export interface Quote {
  en: string
  uk: string
  authorEn: string
  authorUk: string
}

export const QUOTES: Quote[] = [
  { en: 'Let food be thy medicine and medicine be thy food.', uk: 'Нехай їжа буде твоїми ліками, а ліки — твоєю їжею.', authorEn: 'Hippocrates', authorUk: 'Гіппократ' },
  { en: 'Take care of your body. It’s the only place you have to live.', uk: 'Піклуйтеся про своє тіло. Це єдине місце, де вам жити.', authorEn: 'Jim Rohn', authorUk: 'Джим Рон' },
  { en: 'The food you eat can be the safest, most powerful medicine you take.', uk: 'Їжа, яку ви споживаєте, може бути найбезпечнішими й найсильнішими ліками.', authorEn: 'Dr. Mark Hyman', authorUk: 'Д-р Марк Гайман' },
  { en: 'Every meal is a fresh chance to nourish yourself.', uk: 'Кожен прийом їжі — нова нагода нагодувати себе.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
  { en: 'Small steps, every day, become the journey.', uk: 'Маленькі кроки щодня стають дорогою.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
  { en: 'To keep the body in good health is a duty.', uk: 'Підтримувати тіло здоровим — це обов’язок.', authorEn: 'Buddha', authorUk: 'Будда' },
  { en: 'Health is not about the weight you lose, but the life you gain.', uk: 'Здоров’я — не про втрачену вагу, а про набуте життя.', authorEn: 'Dr. Josh Axe', authorUk: 'Д-р Джош Екс' },
  { en: 'Let thy food be simple, varied and whole.', uk: 'Нехай їжа буде простою, різноманітною та цілісною.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
  { en: 'You don’t have to be extreme, just consistent.', uk: 'Не потрібно бути екстремальним — достатньо бути послідовним.', authorEn: 'Unknown', authorUk: 'Невідомий' },
  { en: 'The greatest wealth is health.', uk: 'Найбільше багатство — здоров’я.', authorEn: 'Virgil', authorUk: 'Вергілій' },
  { en: 'Nature does nothing uselessly.', uk: 'Природа не робить нічого марного.', authorEn: 'Aristotle', authorUk: 'Арістотель' },
  { en: 'What you do today can improve all your tomorrows.', uk: 'Те, що ви робите сьогодні, покращує всі ваші завтра.', authorEn: 'Ralph Marston', authorUk: 'Ральф Марстон' },
  { en: 'A healthy outside starts from the inside.', uk: 'Здоров’я зовні починається зсередини.', authorEn: 'Robert Urich', authorUk: 'Роберт Юріч' },
  { en: 'Progress, not perfection.', uk: 'Прогрес, а не досконалість.', authorEn: 'Unknown', authorUk: 'Невідомий' },
  { en: 'Eat for the body you want, not the body you have.', uk: 'Їжте для тіла, яке хочете мати, а не для того, яке маєте.', authorEn: 'Unknown', authorUk: 'Невідомий' },
  { en: 'The sun, the earth, the rain — eat with the seasons.', uk: 'Сонце, земля, дощ — їжте за сезонами.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
  { en: 'Well begun is half done.', uk: 'Добре розпочате — наполовину зроблене.', authorEn: 'Aristotle', authorUk: 'Арістотель' },
  { en: 'Nourish the body, and the mind will follow.', uk: 'Нагодуйте тіло — і розум піде за ним.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
  { en: 'The best project you’ll ever work on is you.', uk: 'Найкращий проєкт у вашому житті — це ви самі.', authorEn: 'Unknown', authorUk: 'Невідомий' },
  { en: 'Mindful bites, brighter days.', uk: 'Свідомі укуси — яскравіші дні.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
  { en: 'One day or day one. You decide.', uk: 'Колись або вже сьогодні. Вирішуйте ви.', authorEn: 'Paulo Coelho', authorUk: 'Пауло Коельйо' },
  { en: 'Health is a relationship between you and your body.', uk: 'Здоров’я — це стосунки між вами та вашим тілом.', authorEn: 'Terri Guillemets', authorUk: 'Террі Гійме' },
  { en: 'Eat slowly. Taste everything. Thank your body.', uk: 'Їжте повільно. Смакуйте все. Дякуйте своєму тілу.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
  { en: 'Strength grows in the moments you keep going.', uk: 'Сила зростає в миті, коли ви продовжуєте йти.', authorEn: 'CaloriBOO', authorUk: 'CaloriBOO' },
]

export function quoteForDate(iso: string, locale: string): Quote {
  const parts = iso.split('-').map(Number)
  const y = parts[0] || 2026
  const m = parts[1] || 1
  const d = parts[2] || 1
  const start = Date.UTC(y, 0, 0)
  const day = Math.floor((Date.UTC(y, m - 1, d) - start) / 86400000)
  const q = QUOTES[Math.abs(day) % QUOTES.length]!
  return locale === 'uk' ? q : q
}
