/* قفزة — game configuration: tuning, worlds, shop items, missions, rivals */
(function (root) {
  'use strict';

  var QConfig = {
    NAME: 'قفزة',
    TAGLINE: 'اقفز، اجمع، ولا تتوقف',
    SLUG: 'qafza',
    VERSION: '1.2.0',
    URL: 'https://gadali606-del.github.io/qafza/',
    STORAGE_KEY: 'qafza_save_v1',
    SAVE_VERSION: 1,

    TUNING: {
      GRAVITY: 1900,
      JUMP_V: 610,
      START_SPEED: 210,
      MAX_SPEED: 430,
      SPEED_RAMP_TAU: 55,
      COYOTE: 0.085,
      BUFFER: 0.12,
      PLAYER_W: 28,
      PLAYER_H: 34,
      COIN_R: 9,
      COIN_SCORE: 5,
      SCORE_PER_UNIT: 0.1,
      FIRST_OBSTACLE_T: 1.9,
      BIRD_FROM_T: 20,
      WIDE_FROM_T: 10,
      TALL_FROM_T: 4,
      MAX_DT: 0.05,
      TIMED_SECONDS: 60
    },

    WORLDS: [
      {
        id: 'waha', name: 'الواحة', emoji: '🌴', goal: 100, decor: 'dunes',
        sky: ['#ffd89b', '#ff9d4d'], sun: '#fff3c4',
        ground: '#c9843f', groundTop: '#e6a85c', groundLine: '#a86a2c',
        hill1: '#e8a35a', hill2: '#f6bc78', obs: '#7a4a22', obsDark: '#563414',
        accent: '#ffb347', night: false
      },
      {
        id: 'shati', name: 'الشاطئ', emoji: '🏖️', goal: 200, decor: 'sea',
        sky: ['#79d8ff', '#e9fbff'], sun: '#fff7b0',
        ground: '#efd089', groundTop: '#f9e2a6', groundLine: '#cfae62',
        hill1: '#2ea6c9', hill2: '#7fd4e8', obs: '#b5683c', obsDark: '#8a4b28',
        accent: '#2ec4b6', night: false
      },
      {
        id: 'hadiqa', name: 'الحديقة', emoji: '🌷', goal: 320, decor: 'flowers',
        sky: ['#8fe3ff', '#e6ffd9'], sun: '#fff9c4',
        ground: '#5cb85c', groundTop: '#7ed957', groundLine: '#3f9142',
        hill1: '#7ccf6a', hill2: '#a8e38a', obs: '#8a5a2b', obsDark: '#5f3c1b',
        accent: '#ff6b9d', night: false
      },
      {
        id: 'ghaba', name: 'الغابة', emoji: '🌲', goal: 460, decor: 'trees',
        sky: ['#56b8a8', '#cdf5dc'], sun: '#f7ffd6',
        ground: '#3f7a4a', groundTop: '#5a9a5f', groundLine: '#2c5a36',
        hill1: '#2f6b4f', hill2: '#4c8f63', obs: '#6b4a2b', obsDark: '#4a3019',
        accent: '#ffd166', night: false
      },
      {
        id: 'jibal', name: 'الجبال', emoji: '⛰️', goal: 620, decor: 'mountains',
        sky: ['#9cc9ee', '#eaf6ff'], sun: '#fffbe6',
        ground: '#8b97a8', groundTop: '#a9b4c4', groundLine: '#6c7686',
        hill1: '#7c8ba1', hill2: '#a7b6c8', obs: '#5b6474', obsDark: '#3e4552',
        accent: '#38bdf8', night: false
      },
      {
        id: 'ghuyum', name: 'الغيوم', emoji: '☁️', goal: 800, decor: 'clouds',
        sky: ['#a8d8ff', '#ffe6f2'], sun: '#fff8d6',
        ground: '#a9b4ff', groundTop: '#dfe6ff', groundLine: '#8490e0',
        hill1: '#ffffff', hill2: '#ffe1f0', obs: '#8b7bd8', obsDark: '#5f52a8',
        accent: '#ff8ad8', night: false
      },
      {
        id: 'madina', name: 'المدينة', emoji: '🏙️', goal: 1000, decor: 'city',
        sky: ['#2b1e63', '#ff8a5c'], sun: '#ffd27d',
        ground: '#3a3358', groundTop: '#514a78', groundLine: '#262040',
        hill1: '#2a2450', hill2: '#3b3168', obs: '#1c1738', obsDark: '#0f0c24',
        accent: '#ffcf5c', night: true
      },
      {
        id: 'layl', name: 'الليل', emoji: '🌙', goal: 1240, decor: 'stars',
        sky: ['#0b1033', '#2a2a6e'], sun: '#f4f1c9',
        ground: '#1f2a52', groundTop: '#2f3d70', groundLine: '#131a3a',
        hill1: '#18204a', hill2: '#232c60', obs: '#0c1230', obsDark: '#060a1e',
        accent: '#ffe28a', night: true
      },
      {
        id: 'fada', name: 'الفضاء', emoji: '🪐', goal: 1500, decor: 'space',
        sky: ['#0a0722', '#2a1259'], sun: '#c7a6ff',
        ground: '#3a2a6e', groundTop: '#5a44a0', groundLine: '#22164a',
        hill1: '#1a1040', hill2: '#2a1a5a', obs: '#12092e', obsDark: '#080418',
        accent: '#7c5cff', night: true
      },
      {
        id: 'qamar', name: 'القمر', emoji: '🌕', goal: 1800, decor: 'moon',
        sky: ['#05060f', '#1b2140'], sun: '#9ad0ff',
        ground: '#8a8fa3', groundTop: '#a9aec0', groundLine: '#6b7085',
        hill1: '#4b5068', hill2: '#636985', obs: '#4e5368', obsDark: '#31354a',
        accent: '#ffd166', night: true
      },
      {
        id: 'shafaq', name: 'الشفق القطبي', emoji: '🌌', goal: 2200, decor: 'aurora',
        sky: ['#081a33', '#165a5a'], sun: '#d9ffe9',
        ground: '#1f3a45', groundTop: '#2e5563', groundLine: '#132530',
        hill1: '#12303a', hill2: '#1c4a52', obs: '#0b1a22', obsDark: '#051015',
        accent: '#6ff5c0', night: true
      },
      {
        id: 'burkan', name: 'البركان', emoji: '🌋', goal: 2600, decor: 'volcano',
        sky: ['#1b0b0b', '#7a2410'], sun: '#ffb347',
        ground: '#3b2420', groundTop: '#5a332a', groundLine: '#241412',
        hill1: '#2a1512', hill2: '#43201a', obs: '#180c0a', obsDark: '#0b0605',
        accent: '#ff6b2c', night: true
      }
    ],

    CHARS: [
      { id: 'najm', name: 'نجم', cost: 0, body: '#ffb020', body2: '#e07b00', belly: '#fff0c2', cheek: '#ff7a59', acc: 'star', desc: 'البطل الأصلي' },
      { id: 'barq', name: 'برق', cost: 120, body: '#3aa0ff', body2: '#1c6fd6', belly: '#e3f3ff', cheek: '#ff8fb1', acc: 'bolt', desc: 'سريع كالبرق' },
      { id: 'fulful', name: 'فلفل', cost: 250, body: '#ff5a5f', body2: '#c62828', belly: '#ffe0d6', cheek: '#ffb3a7', acc: 'horns', desc: 'حار وحماسي' },
      { id: 'nana3', name: 'نعناع', cost: 400, body: '#2ecc8f', body2: '#149b68', belly: '#e2fff2', cheek: '#ffb3c7', acc: 'leaf', desc: 'منعش وخفيف' },
      { id: 'banafsaj', name: 'بنفسج', cost: 650, body: '#9b6bff', body2: '#6a3bd6', belly: '#f0e6ff', cheek: '#ff9ecb', acc: 'glasses', desc: 'ذكي وحكيم' },
      { id: 'mawj', name: 'موج', cost: 900, body: '#1ec8c8', body2: '#0e8f96', belly: '#e0ffff', cheek: '#ffa6c1', acc: 'fin', desc: 'يجري مع الموج' },
      { id: 'dhahab', name: 'ذهب', cost: 1300, body: '#ffd23f', body2: '#c99700', belly: '#fff6cc', cheek: '#ff9f6e', acc: 'crown', desc: 'للملوك فقط' },
      { id: 'hill', name: 'حُلم', cost: 1800, body: '#ff8fd0', body2: '#d64ba0', belly: '#fff0fa', cheek: '#ff6f91', acc: 'halo', desc: 'أسطورة القفز' },
      { id: 'fajr', name: 'فجر', cost: 2300, body: '#ff7e6b', body2: '#e0447a', belly: '#fff0e6', cheek: '#ffb199', acc: 'rays', desc: 'أشعة أول النهار' },
      { id: 'saqr', name: 'صقر', cost: 2800, body: '#d99a4e', body2: '#9c6427', belly: '#ffe9c7', cheek: '#ff9f7a', acc: 'beak', desc: 'عالٍ لا يخاف' },
      { id: 'zabi', name: 'ظبي', cost: 3400, body: '#c8a27a', body2: '#8a6a44', belly: '#fff4e0', cheek: '#ff9eb5', acc: 'antlers', desc: 'رشيق وسريع' },
      { id: 'nahla', name: 'نحلة', cost: 4000, body: '#ffcf3f', body2: '#2b2233', belly: '#fff3b0', cheek: '#ff9ec4', acc: 'antennae', pattern: 'stripes', desc: 'نشيط بلا توقف' },
      { id: 'lulu', name: 'لؤلؤة', cost: 4800, body: '#bfe8ff', body2: '#6fb6e8', belly: '#ffffff', cheek: '#ffb3d1', acc: 'pearl', desc: 'تلمع كاللؤلؤ' },
      { id: 'hibr', name: 'حبر', cost: 5600, body: '#4b3fa8', body2: '#221a5e', belly: '#d9d4ff', cheek: '#8f7bff', acc: 'tentacles', desc: 'غامض وسريع الظل' }
    ],

    THEMES: [
      { id: 'auto', name: 'تلقائي', cost: 0, desc: 'يتغير مع تقدمك في الجولة', decor: null, palette: null },
      {
        id: 'ghorub', name: 'غروب', cost: 200, desc: 'سماء دافئة وغيوم وردية', decor: 'clouds',
        palette: { sky: ['#ff7e5f', '#feb47b'], sun: '#fff1b8', ground: '#6b3e5b', groundTop: '#8a5677', groundLine: '#4d2a42', hill1: '#a44a73', hill2: '#d06f8b', obs: '#40233a', obsDark: '#2a1427', accent: '#ffd166', night: false }
      },
      {
        id: 'layl', name: 'ليل بنفسجي', cost: 400, desc: 'نجوم وهلال بنفسجي', decor: 'stars',
        palette: { sky: ['#140b3a', '#4b2a8a'], sun: '#f7f0c6', ground: '#2a2158', groundTop: '#3c3175', groundLine: '#18123a', hill1: '#1c1548', hill2: '#2c2160', obs: '#100a2c', obsDark: '#070415', accent: '#c4b5fd', night: true }
      },
      {
        id: 'nahr', name: 'نهر أخضر', cost: 600, desc: 'أشجار كثيفة تنعش العين', decor: 'trees',
        palette: { sky: ['#6fd6c1', '#e0fff4'], sun: '#f6ffd9', ground: '#2f6b4a', groundTop: '#48916a', groundLine: '#204d35', hill1: '#25604a', hill2: '#3e8a68', obs: '#59402a', obsDark: '#3a2a18', accent: '#ffd166', night: false }
      },
      {
        id: 'thalj', name: 'ثلج', cost: 900, desc: 'قمم بيضاء وسماء زرقاء', decor: 'mountains',
        palette: { sky: ['#a9c9f2', '#ffffff'], sun: '#fffbe6', ground: '#c7d6ea', groundTop: '#eef5ff', groundLine: '#9db0cc', hill1: '#9db5d4', hill2: '#c6d8ee', obs: '#6b7c96', obsDark: '#4a5870', accent: '#38bdf8', night: false }
      },
      {
        id: 'fajr', name: 'فجر وردي', cost: 1300, desc: 'غيوم وردية وضوء دافئ', decor: 'clouds',
        palette: { sky: ['#ff9fb2', '#ffe3b3'], sun: '#fff6d8', ground: '#6a4a6b', groundTop: '#8c648c', groundLine: '#4a314b', hill1: '#b06a8f', hill2: '#e3a2b8', obs: '#4a2440', obsDark: '#2e1428', accent: '#ffd166', night: false }
      },
      {
        id: 'bahri', name: 'بحر عميق', cost: 1700, desc: 'أعماق زرقاء وموج هادئ', decor: 'sea',
        palette: { sky: ['#04304a', '#0b7a8a'], sun: '#c9f7ff', ground: '#0c3b52', groundTop: '#155a72', groundLine: '#072737', hill1: '#0a465a', hill2: '#13808f', obs: '#06202e', obsDark: '#03121b', accent: '#4fe3d0', night: false }
      },
      {
        id: 'nayn', name: 'نيون', cost: 2200, desc: 'مدينة ليلية بأضواء نيون', decor: 'city',
        palette: { sky: ['#100626', '#5a1a8a'], sun: '#ff5ac8', ground: '#1a1036', groundTop: '#2a1a56', groundLine: '#0e0822', hill1: '#24124a', hill2: '#3a1c6a', obs: '#0b0620', obsDark: '#05030f', accent: '#5ef2ff', night: true }
      }
    ],

    TRAILS: [
      { id: 'none', name: 'بدون', cost: 0, color: null },
      { id: 'sharar', name: 'شرارات', cost: 100, color: '#ffb020' },
      { id: 'nujum', name: 'نجوم', cost: 250, color: '#ffe066' },
      { id: 'qaws', name: 'قوس قزح', cost: 500, color: 'rainbow' }
    ],

    MISSION_POOL: [
      { id: 'coins', text: 'اجمع {goal} عملة اليوم', goals: [20, 30, 40], rewards: [30, 40] },
      { id: 'runs', text: 'العب {goal} جولات', goals: [3, 4, 5], rewards: [30, 40] },
      { id: 'jumps', text: 'اقفز {goal} قفزة', goals: [30, 50, 70], rewards: [30, 35] },
      { id: 'obstacles', text: 'تخطَّ {goal} عقبة', goals: [10, 15, 25], rewards: [35, 45] },
      { id: 'bestRun', text: 'سجّل {goal} نقطة في جولة واحدة', goals: [150, 250, 350], rewards: [50, 60] },
      { id: 'seconds', text: 'العب {goal} ثانية اليوم', goals: [60, 90, 120], rewards: [30, 40] },
      { id: 'coinsRun', text: 'اجمع {goal} عملة في جولة واحدة', goals: [8, 12, 16], rewards: [40, 50] },
      { id: 'bests', text: 'حسّن رقمك القياسي {goal} مرة', goals: [1, 2], rewards: [60, 70] }
    ],

    RIVAL_NAMES: [
      'أبو أنس', 'سارة', 'محمد', 'ليلى', 'يوسف', 'نور', 'خالد', 'هبة',
      'عمر', 'رنا', 'زياد', 'ملاك', 'حمزة', 'جنى', 'سلمى', 'آدم'
    ],

    RIVAL_COLORS: ['#ff8a1f', '#6c4cff', '#12b886', '#e64980', '#38bdf8', '#f59f00', '#845ef7', '#20c997'],

    /* online leaderboard limits (see docs/LEADERBOARD.md) */
    ONLINE: {
      TOP_KEEP: 50,
      TOP_SHOW: 20,
      MAX_SCORE: 100000,
      MAX_SECONDS: 36000,
      SCORE_PER_SEC_CAP: 90,
      MIN_INTERVAL_MS: 15000,
      MAX_PER_10MIN: 6,
      TIMEOUT_MS: 6000
    },

    /* ad network SDK entry points — loaded only when QAdsConfig.enabled && provider && gameId are set */
    AD_SDKS: {
      gamemonetize: 'https://api.gamemonetize.com/sdk.js',
      playgama: 'https://bridge.playgama.com/v2/stable/playgama-bridge.js',
      gamedistribution: 'https://html5.api.gamedistribution.com/main.min.js'
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = QConfig;
  root.QConfig = QConfig;
})(typeof globalThis !== 'undefined' ? globalThis : this);
