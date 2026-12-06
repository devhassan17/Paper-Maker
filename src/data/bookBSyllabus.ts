export function getBookBSubTopics(topic: string, className = ""): string[] {
  const t = topic.toLowerCase();
  const is10th = /10th/i.test(className);
  const is11thOr12th = /11th|12th/i.test(className);

  // ==================== URDU B (اردو قواعد و انشاء) ====================
  if (/خطوط/.test(topic)) {
    return [
      "خط 1: والد کے نام خط (جیب خرچ یا خیریت معلوم کرنے کے لیے)",
      "خط 2: والد کے نام خط (والدہ کی بیماری یا امتحان میں کامیابی کی اطلاع)",
      "خط 3: بڑے بھائی کے نام خط (امتحانات کی تیاری کے بارے میں)",
      "خط 4: چھوٹے بھائی کے نام خط (بری صحبت سے بچنے اور محنت کی تلقین)",
      "خط 5: چچا / ماموں کے نام خط (تحفے پر شکریہ)",
      "خط 6: دوست کے نام خط (امتحان میں کامیابی پر مبارکباد)",
      "خط 7: دوست کے نام خط (والد کے انتقال پر تعزیت)",
      "خط 8: دوست کے نام خط (شادی / تعطیلات میں شرکت کی دعوت)",
      "خط 9: ایڈیٹر کے نام خط (محلے کی صفائی / بجلی / ٹریفک مسائل)",
      "خط 10: کتب فروش کے نام خط (کتابیں منگوانے کے لیے)",
    ];
  }

  if (/درخواست/.test(topic)) {
    return [
      "درخواست 1: فیس معافی کے لیے درخواست",
      "درخواست 2: بیماری کی رخصت کے لیے درخواست",
      "درخواست 3: ضروری کام کی رخصت کے لیے درخواست",
      "درخواست 4: سکول چھوڑنے کا سرٹیفکیٹ (SLC) حاصل کرنے کی درخواست",
      "درخواست 5: کریکٹر سرٹیفکیٹ حاصل کرنے کی درخواست",
      "درخواست 6: جرمانہ معافی کے لیے درخواست",
      "درخواست 7: محلے کی صفائی / پینے کے پانی کے لیے چیئرمین کے نام درخواست",
      "درخواست 8: دوبارہ داخلہ / وظیفہ کے حصول کی درخواست",
    ];
  }

  if (/کہانی/.test(topic)) {
    return [
      "کہانی 1: اتفاق میں برکت ہے (کبوتر اور شکاری)",
      "کہانی 2: اتحاد کی طاقت (بوڑھا کسان اور اس کے بیٹے)",
      "کہانی 3: جھوٹ کی سزا (چرواہا اور بھیڑیا)",
      "کہانی 4: لالچ بری بلا ہے (لالچی کتا)",
      "کہانی 5: غرور کا سر نیچا (خرگوش اور کچھوا)",
      "کہانی 6: سچ کی برکت (سچا لکڑہارا / شیخ عبدالقادر جیلانی)",
      "کہانی 7: پیاسا کوا (ضرورت ایجاد کی ماں ہے)",
      "کہانی 8: جیسی کرنی ویسی بھرنی",
      "کہانی 9: نیکی کر دریا میں ڈال (فاختہ اور شہد کی مکھی)",
      "کہانی 10: خوشامد بری بلا ہے (لومڑی اور کوا)",
    ];
  }

  if (/مکالمہ/.test(topic)) {
    return [
      "مکالمہ 1: استاد اور شاگرد کے درمیان (پڑھائی اور وقت کی پابندی)",
      "مکالمہ 2: دو ہم جماعتوں کے درمیان (امتحان کی تیاری)",
      "مکالمہ 3: دکاندار اور گاہک کے درمیان (مہنگائی / خرید و فروخت)",
      "مکالمہ 4: ڈاکٹر اور مریض کے درمیان",
      "مکالمہ 5: دو دوستوں کے درمیان (کھیلوں اور صحت کی اہمیت)",
      "مکالمہ 6: درزی اور گاہک کے درمیان",
      "مکالمہ 7: دو شہریوں کے درمیان (ماحولیاتی آلودگی / ٹریفک قوانین)",
    ];
  }

  if (/مضمون/.test(topic)) {
    return [
      "مضمون 1: سیرتِ النبی ﷺ (محسنِ انسانیت)",
      "مضمون 2: قائداعظم محمد علی جناح",
      "مضمون 3: علامہ محمد اقبال (شاعرِ مشرق)",
      "مضمون 4: حبِ وطن / وطن سے محبت",
      "مضمون 5: تعلیمِ نسواں / علم کے فوائد",
      "مضمون 6: وقت کی پابندی",
      "مضمون 7: والدین کی خدمت اور احترام",
      "مضمون 8: سائنس کے کرشمے",
      "مضمون 9: محنت کی عظمت اور برکتیں",
      "مضمون 10: کتب بینی کے فوائد",
      "مضمون 11: برسات کا موسم / صبح کی سیر",
      "مضمون 12: ماحولیاتی آلودگی اور اس کا تدارک",
      "مضمون 13: کمپیوٹر اور انٹرنیٹ (فوائد و نقصانات)",
      "مضمون 14: یومِ آزادی (14 اگست)",
      "مضمون 15: کھیل اور صحت",
    ];
  }

  if (/تفہیم/.test(topic)) {
    return [
      "عبارت 1 تا 5 (قواعد و انشاء حل شدہ)",
      "عبارت 6 تا 10 (قواعد و انشاء حل شدہ)",
      "عبارت 11 تا 15 (قواعد و انشاء مشقی)",
      "غیر درسی / اضافی تفہیمِ عبارت",
    ];
  }

  if (/واحد|مذکر|متضاد|مترادف|محاورات|ضرب الامثال|جملوں|قواعد|تلخیص|تشریح/.test(topic)) {
    return [
      "واحد جمع (PTB قواعد و انشاء)",
      "مذکر مؤنث (تذکیر و تانیث)",
      "الفاظ متضاد",
      "الفاظ مترادف",
      "ضرب الامثال کی تکمیل اور مفہوم",
      "محاورات کا جملوں میں استعمال",
      "جملوں کی درستگی",
      "سابقے اور لاحقے",
      "اسم، فعل، حرف اور اقسامِ کلمہ",
      "رموزِ اوقاف اور امدادی افعال",
    ];
  }

  // ==================== ENGLISH B (PTB Grammar & Composition) ====================
  if (/letter|application/.test(t)) {
    if (is11thOr12th) {
      return [
        "Application: Full Fee Concession",
        "Application: Sick Leave / Urgent Piece of Work",
        "Application: Character / College Leaving Certificate",
        "Application: Remission of Fine",
        "Application: Re-admission / Scholarship",
        "Letter 1: To father about hostel life / studies",
        "Letter 2: To mother inquiring about her health",
        "Letter 3: To younger brother advising against bad company",
        "Letter 4: To friend congratulating on exam success",
        "Letter 5: To friend condoling death of father/mother",
      ];
    }
    return [
      "Letter 1: To mother who is worried about your health",
      "Letter 2: To father asking about mother's health",
      "Letter 3: To sister congratulating her on exam success",
      "Letter 4: To mother about the test you have just taken",
      "Letter 5: To father requesting extra funds for hostel dues",
      "Letter 6: To brother about importance of science subjects",
      "Letter 7: To friend inviting him to spend summer holidays",
      "Letter 8: To friend congratulating on sister's marriage",
      "Letter 9: To uncle thanking him for a gift",
      "Letter 10: To friend condoling the death of his mother",
      "Letter 11: To younger brother advising attention to studies",
      "Letter 12: To friend inviting him to visit hometown",
      "Letter 13: To father explaining failure in examination",
      "Letter 14: To bookseller complaining about delay in books",
      "Letter 15: To friend congratulating on brilliant exam success",
    ];
  }

  if (/comprehension/.test(t)) {
    return [
      "Solved Passage 1: The Hungry Wolf",
      "Solved Passage 2: The Thirsty Fox and the Goat",
      "Solved Passage 3: The Foolish Stag at the Stream",
      "Solved Passage 4: King Robert Bruce and the Spider",
      "Solved Passage 5: Choice of a Profession",
      "Solved Passage 6: Making Pottery on the Potter's Wheel",
      "Solved Passage 7: The Sultan and His Agents",
      "Solved Passage 8: Musa in Chief Command",
      "Solved Passage 9: Early Rising is a Good Habit",
      "Solved Passage 10: Social Insects (Ants)",
      "Unsolved Passages 1–5 (PTB Exercise)",
      "Unsolved Passages 6–10 (PTB Exercise)",
      "Unsolved Passages 11–15 (PTB Exercise)",
    ];
  }

  if (/voice/.test(t)) {
    return [
      "Present Indefinite Tense (Active ↔ Passive)",
      "Present Continuous Tense (Active ↔ Passive)",
      "Present Perfect Tense (Active ↔ Passive)",
      "Past Indefinite Tense (Active ↔ Passive)",
      "Past Continuous Tense (Active ↔ Passive)",
      "Past Perfect Tense (Active ↔ Passive)",
      "Future Indefinite Tense (Active ↔ Passive)",
      "Future Perfect Tense (Active ↔ Passive)",
      "Imperative Sentences (Let + ...)",
      "Interrogative & Modal Verbs (can, may, should, must)",
    ];
  }

  if (/tense|verb/.test(t)) {
    return [
      "Present Indefinite Tense",
      "Present Continuous Tense",
      "Present Perfect Tense",
      "Present Perfect Continuous Tense",
      "Past Indefinite Tense",
      "Past Continuous Tense",
      "Past Perfect Tense",
      "Past Perfect Continuous Tense",
      "Future Indefinite Tense",
      "Future Continuous Tense",
      "Future Perfect Tense",
      "Future Perfect Continuous Tense",
      "Use of Is/Am/Are, Was/Were, Has/Have/Had & It/There",
    ];
  }

  if (/direct|indirect|narration/.test(t)) {
    return [
      "Assertive Sentences",
      "Interrogative Sentences (Wh- & Helping Verbs)",
      "Imperative Sentences (Orders, Requests, Advice)",
      "Exclamatory Sentences",
      "Optative Sentences (Prayers & Wishes)",
      "Universal Truths & Present/Future Reporting Verb",
    ];
  }

  if (/stor/.test(t)) {
    return [
      "Story 1: A Farmer and His Sons (Union is Strength)",
      "Story 2: The Kindness of Rasoolullah (SAW)",
      "Story 3: Robbers Turn into Good Citizens",
      "Story 4: The Muslim Brotherhood",
      "Story 5: A Foolish Stag (Pride Hath a Fall)",
      "Story 6: The Donkey Trapped in His Own Trick",
      "Story 7: A Friend in Need is a Friend Indeed",
      "Story 8: A Faithful Friend",
      "Story 9: A Big Reward (The Wolf and the Crane)",
      "Story 10: The Tailor and the Elephant",
      "Story 11: The Boy Who Cried Wolf",
      "Story 12: The Jester and the King",
    ];
  }

  if (/dialogue/.test(t)) {
    return [
      "Dialogue 1: Between a Teacher and a Student",
      "Dialogue 2: Between Two Students Regarding Prayers / Studies",
      "Dialogue 3: Between a Tailor and a Customer",
      "Dialogue 4: Between a Brother and a Sister Concerning Time",
      "Dialogue 5: Between Two Friends About Health / Sports",
      "Dialogue 6: Between a Doctor and a Patient",
      "Dialogue 7: Between a Buyer and a Shopkeeper",
    ];
  }

  if (/essay|paragraph/.test(t)) {
    return [
      "My Last Day at School",
      "Sports and Games",
      "My House / My School",
      "Courtesy",
      "Libraries",
      "Health",
      "A Rainy Day",
      "A Scene at a Railway Station",
      "A Hockey Match / A Cricket Match",
      "A True Muslim",
      "Life in a Big City / Village Life",
      "Television / Computers",
      "A Visit to a Hill Station / Historical Place",
      "Quaid-e-Azam Muhammad Ali Jinnah",
      "Allama Iqbal",
      "The Teacher I Like the Best",
      "A Road Accident / A House on Fire",
      "Tolerance / My Neighbour",
    ];
  }

  if (/pair of words|idiom|words/.test(t)) {
    return [
      "Set 1 (Items 1–20 from PTB List)",
      "Set 2 (Items 21–40 from PTB List)",
      "Set 3 (Items 41–60 from PTB List)",
      "Set 4 (Items 61–78 from PTB List)",
    ];
  }

  if (/translation/.test(t)) {
    if (is10th) {
      return [
        "PTB Urdu-to-English Paragraphs 1–10",
        "PTB Urdu-to-English Paragraphs 11–20",
        "PTB Urdu-to-English Paragraphs 21–30",
        "PTB Urdu-to-English Paragraphs 31–40",
      ];
    }
    return [
      "Present Tenses Translation Sentences",
      "Past Tenses Translation Sentences",
      "Future Tenses Translation Sentences",
      "Use of Is/Am/Are, Was/Were, Has/Have/Had & It/There",
    ];
  }

  if (/summar/.test(t)) {
    if (is10th) {
      return [
        "Poem 1: My Beloved Pakistan",
        "Poem 2: Time",
        "Poem 3: The Road Not Taken",
      ];
    }
    return ["Poem 1: Daffodils", "Poem 2: If"];
  }

  return [];
}

export interface BookBAlpDetails {
  excludedSubTopics: string[];
  alpCoreSubTopics: string[];
  alpNote: string;
}

export function getBookBAlpDetails(
  topic: string,
  className = ""
): BookBAlpDetails {
  const t = topic.toLowerCase();
  const is10th = /10th/i.test(className);
  const is9th = /9th/i.test(className);
  const all = getBookBSubTopics(topic, className);

  // 10th English Summaries: Unit 7 "Time" is officially excluded under PECTAA ALP
  if (/summar/.test(t) && is10th) {
    const excluded = ["Poem 2: Time"];
    return {
      excludedSubTopics: excluded,
      alpCoreSubTopics: all.filter((s) => !excluded.includes(s)),
      alpNote:
        "PECTAA ALP: Unit 7 (Time) is excluded — no summary or stanza from 'Time'.",
    };
  }

  // 9th English Summaries
  if (/summar/.test(t) && is9th) {
    return {
      excludedSubTopics: [],
      alpCoreSubTopics: all,
      alpNote:
        "PECTAA ALP: Both active textbook poems (Daffodils & If) are included.",
    };
  }

  // Letters (9th PTB)
  if (/letter|application/.test(t) && !/خطوط|درخواست/.test(topic)) {
    return {
      excludedSubTopics: [],
      alpCoreSubTopics: all.slice(0, 10),
      alpNote:
        "PECTAA ALP: PTB Letters/Applications remain active; 'ALP Core' selects the top 10 BISE Lahore priority items.",
    };
  }

  // Comprehension Passages
  if (/comprehension/.test(t)) {
    return {
      excludedSubTopics: [],
      alpCoreSubTopics: all.slice(0, 10),
      alpNote:
        "PECTAA ALP: PTB Solved Passages 1–10 & practice exercises remain active under SLO reading comprehension.",
    };
  }

  // Active & Passive Voice / Tenses / Direct & Indirect
  if (/voice|tense|verb|direct|indirect|narration/.test(t)) {
    return {
      excludedSubTopics: [],
      alpCoreSubTopics: all,
      alpNote:
        "PECTAA ALP: Core functional grammar & SLO-based sentence transformation rules remain fully active.",
    };
  }

  // Stories / Dialogues / Essays
  if (/stor|dialogue|essay|paragraph/.test(t)) {
    return {
      excludedSubTopics: [],
      alpCoreSubTopics: all.slice(0, Math.min(8, all.length)),
      alpNote:
        "PECTAA ALP: Standard PTB composition topics remain active as per BISE Lahore pairing scheme.",
    };
  }

  // Urdu B (اردو قواعد و انشاء)
  if (/خطوط|درخواست|کہانی|مکالمہ|مضمون|تفہیم|واحد|مذکر|متضاد|محاورات|قواعد|خلاصہ|تشریح/.test(topic)) {
    return {
      excludedSubTopics: [],
      alpCoreSubTopics: all.slice(0, Math.min(7, all.length)),
      alpNote: is9th
        ? "PECTAA ALP: قواعد و انشاء شاملِ نصاب ہے (خارج شدہ 4 اسباق: ابتدائی حساب، بھیڑیا، کرکٹ اور مشاعرہ، اور آتش کی غزل سے خلاصہ/تشریح نہیں آئے گی)۔"
        : "PECTAA ALP: اردو قواعد و انشاء کے تمام بنیادی موضوعات بورڈ پیئرنگ سکیم کے مطابق شامل ہیں۔",
    };
  }

  return {
    excludedSubTopics: [],
    alpCoreSubTopics: all,
    alpNote:
      "PECTAA ALP: Follow official BISE Lahore Smart Syllabus & SLO exam pattern.",
  };
}

