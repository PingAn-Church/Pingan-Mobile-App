import {
  SPIRITUAL_GIFTS,
  type LocalizedText,
  type SupportedLanguage,
} from "./spiritualGiftData";

/**
 * Plain-language reading of each gift and where someone with it might serve.
 *
 * Unlike the definitions in spiritualGiftData.ts, none of this comes from the
 * Wagner source: it is drafted for the app and is pending review by church
 * staff (see docs/SpiritualGiftContentNotes.md). Kept in its own file so the
 * reviewed source material and the drafted guidance are never edited together.
 */
export interface SpiritualGiftInsight {
  /** One or two everyday sentences: what this gift looks like in a person. */
  summary: LocalizedText;
  /** Three places to try serving. Suggestions, not assignments. */
  ministries: Record<SupportedLanguage, string[]>;
}

const GIFT_INSIGHTS: Record<string, SpiritualGiftInsight> = {
  prophecy: {
    summary: {
      zh: "你常在祷告和读经中领受适时的提醒或鼓励，并有负担把它说出来，使人得造就、安慰和劝勉。",
      en: "You often receive a timely word of encouragement or warning in prayer and Scripture, and feel compelled to share it so that others are built up and comforted.",
    },
    ministries: {
      zh: ["祷告会与代祷团队", "讲道或分享信息的服事", "在小组中以话语鼓励、提醒肢体"],
      en: ["Prayer meetings and the intercession team", "Preaching or sharing a message", "Encouraging and cautioning others in your small group"],
    },
  },
  pastoring: {
    summary: {
      zh: "你愿意长期陪伴一群人，关心他们的属灵成长，像牧人照看羊群一样。",
      en: "You are willing to walk with a group of people over the long term and care about their spiritual growth, as a shepherd looks after a flock.",
    },
    ministries: {
      zh: ["小组长或副组长", "新朋友和初信者的跟进与陪伴", "门徒带领、一对一陪读"],
      en: ["Small group leader or co-leader", "Following up with newcomers and new believers", "Discipling others or reading Scripture one-to-one"],
    },
  },
  teaching: {
    summary: {
      zh: "你善于把圣经真理讲得清楚明白，让人听得懂、学得会、用得上。",
      en: "You explain biblical truth clearly, so that people understand it, learn it and can put it to use.",
    },
    ministries: {
      zh: ["主日学、儿童或青少年教导", "查经带领、课程讲员", "编写学习材料、制作线上课程"],
      en: ["Sunday school, children's or youth teaching", "Leading Bible study or teaching a course", "Writing study material or building online courses"],
    },
  },
  wisdom: {
    summary: {
      zh: "面对具体的难题，你常能看出该怎样把所知道的真理用出来，给出切实可行的建议。",
      en: "Faced with a concrete problem, you can often see how known truth applies to it and offer advice people can actually act on.",
    },
    ministries: {
      zh: ["辅导与陪谈", "参与事工策划和同工会的讨论", "陪伴肢体面对人生中的重要抉择"],
      en: ["Counselling and listening", "Taking part in ministry planning and leaders' discussions", "Walking with people through major life decisions"],
    },
  },
  knowledge: {
    summary: {
      zh: "你喜欢深入研读、搜集和整理，能把复杂的道理梳理清楚，供教会使用。",
      en: "You enjoy studying deeply, gathering and organising what you find, and making complex ideas clear for the church to use.",
    },
    ministries: {
      zh: ["圣经研究与查经资料的预备", "课程内容、文字与翻译事工", "整理教会的资料、图书与资源"],
      en: ["Bible research and preparing study notes", "Course content, writing and translation", "Organising the church's records, library and resources"],
    },
  },
  exhortation: {
    summary: {
      zh: "你说的话常让人得安慰、被鼓励，你也愿意陪人走过低谷、重新得力。",
      en: "Your words tend to comfort and encourage, and you are willing to stay with people through a low season until they find strength again.",
    },
    ministries: {
      zh: ["关怀探访与陪谈", "小组中的鼓励与跟进", "新朋友来访之后的后续关怀"],
      en: ["Care visits and listening", "Encouraging and following up in your small group", "Keeping in touch with newcomers after their first visit"],
    },
  },
  discernment: {
    summary: {
      zh: "你对属灵的事比较敏锐，能分辨一件事是否合乎神的心意。",
      en: "You are sensitive in spiritual matters and can tell whether something is in line with God's heart.",
    },
    ministries: {
      zh: ["祷告与代祷团队", "协助牧者察验教导和分享的内容", "为事工的重要决定守望祷告"],
      en: ["Prayer and intercession team", "Helping pastors weigh teaching and shared messages", "Praying watchfully over major ministry decisions"],
    },
  },
  giving: {
    summary: {
      zh: "你乐意并且喜乐地把金钱和物资投入神的工作，也看重它们被好好使用。",
      en: "You gladly and cheerfully put money and material resources into God's work, and you care that they are used well.",
    },
    ministries: {
      zh: ["支持宣教、慈惠和事工的需要", "参与财务或慈惠基金的服事", "留意并回应肢体的实际缺乏"],
      en: ["Supporting missions, mercy work and ministry needs", "Serving with finance or the benevolence fund", "Noticing and meeting practical needs among members"],
    },
  },
  helps: {
    summary: {
      zh: "你乐于在幕后分担别人的担子，让带领的人可以专心做好他们的服事。",
      en: "You are glad to carry part of someone else's load behind the scenes, freeing those who lead to concentrate on their own ministry.",
    },
    ministries: {
      zh: ["作牧者或事工负责人的助手", "聚会前后的预备与支援", "场地、物资、影音等后勤配搭"],
      en: ["Assisting a pastor or ministry leader", "Setting up before and clearing up after gatherings", "Logistics: venue, supplies, audio-visual"],
    },
  },
  mercy: {
    summary: {
      zh: "你容易体会受苦之人的感受，并愿意用实际行动去陪伴他们、减轻他们的痛苦。",
      en: "You readily feel what suffering people feel, and you act on it to keep them company and ease their pain.",
    },
    ministries: {
      zh: ["探访病人、长者和有需要的家庭", "关怀与慈惠事工", "陪伴经历丧亲、患病或情绪困扰的人"],
      en: ["Visiting the sick, the elderly and families in need", "Care and mercy ministry", "Keeping company with people facing bereavement, illness or distress"],
    },
  },
  missionary: {
    summary: {
      zh: "你容易适应不同的文化和环境，愿意跨出熟悉的圈子去服事人。",
      en: "You adapt easily to other cultures and settings, and are willing to step outside what is familiar in order to serve.",
    },
    ministries: {
      zh: ["短期宣教与跨文化服事", "关怀新移民、留学生或外籍人士", "支持并联络宣教士"],
      en: ["Short-term missions and cross-cultural service", "Caring for new migrants, overseas students or foreigners", "Supporting and keeping in touch with missionaries"],
    },
  },
  evangelism: {
    summary: {
      zh: "你乐于也善于向还不认识耶稣的人讲述福音，并陪他们走进教会。",
      en: "You enjoy telling people who do not yet know Jesus about the gospel, you do it well, and you walk with them into the church.",
    },
    ministries: {
      zh: ["福音聚会、布道与外展活动", "个人谈道，陪伴慕道的朋友", "福音性小组、慕道班"],
      en: ["Gospel meetings, evangelism and outreach events", "Personal evangelism and befriending seekers", "Seeker groups and enquirers' classes"],
    },
  },
  hospitality: {
    summary: {
      zh: "你喜欢敞开家门、预备饭食，让人一来就感到温暖、被接纳。",
      en: "You like to open your home and put food on the table, so that people feel warm and accepted the moment they arrive.",
    },
    ministries: {
      zh: ["主日招待与新朋友接待", "开放家庭给小组聚会", "接待客人、讲员或有需要的肢体"],
      en: ["Sunday welcome team and greeting newcomers", "Hosting a small group in your home", "Hosting guests, speakers or members in need"],
    },
  },
  faith: {
    summary: {
      zh: "你对神的应许和带领有超乎寻常的把握，在别人犹豫的时候仍能坚定仰望。",
      en: "You have unusual confidence in God's promises and leading, and keep trusting steadily when others hesitate.",
    },
    ministries: {
      zh: ["祷告会与代祷守望", "参与新事工的开拓和异象分享", "在困难的时候鼓励肢体信靠神"],
      en: ["Prayer meetings and watchful intercession", "Helping to start new ministries and share vision", "Encouraging others to trust God in hard times"],
    },
  },
  leadership: {
    summary: {
      zh: "你能看见方向、定下目标，并带动大家同心朝着目标去做。",
      en: "You see where things should go, set the goal, and move people to work towards it together.",
    },
    ministries: {
      zh: ["小组或事工团队的带领", "活动和项目的统筹", "栽培并带领新同工"],
      en: ["Leading a small group or ministry team", "Heading up events and projects", "Training and leading new co-workers"],
    },
  },
  administration: {
    summary: {
      zh: "你擅长把目标变成计划，安排好人手、时间和流程，让事情有条不紊地完成。",
      en: "You are good at turning a goal into a plan and arranging the people, time and steps so that things get done in good order.",
    },
    ministries: {
      zh: ["行政与办公室支援", "活动策划、排班和流程安排", "财务、资料与场地管理"],
      en: ["Administration and office support", "Event planning, rosters and run sheets", "Managing finance, records and venues"],
    },
  },
  miracles: {
    summary: {
      zh: "你曾在祷告和服事中经历神超乎寻常的作为，也相信祂今天仍然行大事。",
      en: "You have seen God act in extraordinary ways through prayer and ministry, and believe He still does great things today.",
    },
    ministries: {
      zh: ["祷告会与代祷团队", "为有特别需要的人祷告", "分享见证，激励肢体的信心"],
      en: ["Prayer meetings and the intercession team", "Praying for people with particular needs", "Sharing testimony to strengthen others' faith"],
    },
  },
  healing: {
    summary: {
      zh: "你对病痛中的人特别有负担，愿意为他们祷告，也曾看见神的医治。",
      en: "You carry a particular burden for people who are ill, are willing to pray for them, and have seen God heal.",
    },
    ministries: {
      zh: ["医治祷告与病人探访", "关怀病患和他们的家人", "祷告会中的代祷服事"],
      en: ["Prayer for healing and visiting the sick", "Caring for patients and their families", "Interceding at prayer meetings"],
    },
  },
  tongues: {
    summary: {
      zh: "你在祷告或敬拜中，会用自己没有学过的语言向神说话。",
      en: "In prayer or worship, you speak to God in a language you have never learned.",
    },
    ministries: {
      zh: ["个人的灵修与祷告生活", "祷告会与代祷团队", "在牧者引导下，按教会的次序运用"],
      en: ["Your own devotional and prayer life", "Prayer meetings and the intercession team", "Used in church order, under your pastors' guidance"],
    },
  },
  interpretation: {
    summary: {
      zh: "有人说方言的时候，你能明白其中的意思，并用大家听得懂的话说出来。",
      en: "When someone speaks in tongues, you understand what is meant and can say it in words everyone follows.",
    },
    ministries: {
      zh: ["祷告会与代祷团队", "与说方言的肢体配搭", "在牧者引导下，按教会的次序运用"],
      en: ["Prayer meetings and the intercession team", "Serving alongside those who speak in tongues", "Used in church order, under your pastors' guidance"],
    },
  },
  "voluntary-poverty": {
    summary: {
      zh: "你甘心过简朴的生活，把省下来的时间和资源更多用在神的事上。",
      en: "You are content to live simply, so that the time and resources you save can go to God's work.",
    },
    ministries: {
      zh: ["慈惠与扶贫事工", "宣教或需要长期委身的服事", "以简朴生活的榜样和分享鼓励人"],
      en: ["Mercy work and service among the poor", "Missions or ministries needing long-term commitment", "Encouraging others by the example of a simple life"],
    },
  },
  celibacy: {
    summary: {
      zh: "你能安然、喜乐地过单身生活，并因此有更多时间和自由专心服事主。",
      en: "You live single contentedly and gladly, and that gives you more time and freedom to devote to serving the Lord.",
    },
    ministries: {
      zh: ["需要灵活时间或长时间投入的服事", "短期宣教、外展等需要出行的服事", "关怀与陪伴单身的肢体"],
      en: ["Ministries that need flexible or extended hours", "Short-term missions, outreach and other service involving travel", "Caring for and befriending single members"],
    },
  },
  intercession: {
    summary: {
      zh: "你能长时间、持续地为人和事祷告，并常常看到祷告得到具体的回应。",
      en: "You can pray for people and situations at length and persistently, and you often see specific answers.",
    },
    ministries: {
      zh: ["祷告会与代祷团队", "为牧者、同工和宣教士守望", "收集并跟进肢体的代祷事项"],
      en: ["Prayer meetings and the intercession team", "Praying for pastors, co-workers and missionaries", "Collecting and following up prayer requests"],
    },
  },
  exorcism: {
    summary: {
      zh: "你明白属灵争战的真实，曾奉主的名为受邪灵搅扰的人祷告，并看见他们得释放。",
      en: "You know spiritual warfare is real, and have prayed in the Lord's name for people troubled by evil spirits and seen them set free.",
    },
    ministries: {
      zh: ["祷告与代祷团队", "在牧者的带领和遮盖下参与释放祷告", "为肢体的属灵争战守望"],
      en: ["Prayer and intercession team", "Deliverance prayer, under your pastors' leadership and covering", "Praying watchfully for members in spiritual battles"],
    },
  },
  service: {
    summary: {
      zh: "你容易留意到没人顾及的实际需要，并且动手把它做好。",
      en: "You tend to notice the practical needs nobody else has picked up, and you get on and meet them.",
    },
    ministries: {
      zh: ["场地布置、清洁与维修", "影音、交通、膳食等实务配搭", "活动中的各类事务支援"],
      en: ["Venue set-up, cleaning and maintenance", "Practical teams: audio-visual, transport, meals", "Hands-on support at events"],
    },
  },
};

// A gift without guidance would render an empty card on the results screen, so
// fail at load, the same way the gift list checks its own length.
const missing = SPIRITUAL_GIFTS.filter((gift) => !GIFT_INSIGHTS[gift.id]).map((gift) => gift.id);
if (missing.length > 0) {
  throw new Error(`Spiritual gift insights missing for: ${missing.join(", ")}`);
}

export function getGiftInsight(giftId: string): SpiritualGiftInsight {
  return GIFT_INSIGHTS[giftId];
}
