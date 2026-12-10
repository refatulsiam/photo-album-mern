// নমুনা ছবি — সিয়ামের শেয়ার করা Google Photos অ্যালবামের আসল ছবি (12টার মধ্যে 11টা)।
// একটা স্ক্রিনশট (ভিডিও কলের স্ক্রিনশট) ইচ্ছা করে বাদ দেওয়া হয়েছে — ওটা গ্যালারির ছবি নয়।
// ক্যাপশনগুলো ছবিতে যা দেখা যায় তা-ই লেখা হয়েছে (শাড়ির রং, ফুল, হাসি ইত্যাদি) —
// কোনো নির্দিষ্ট স্থান/অনুষ্ঠানের নাম অনুমান করে লেখা হয়নি। তারিখ: যেসব ছবিতে
// ক্যামেরার তারিখ ছাপা আছে সেটাই ব্যবহার করা হয়েছে; বাকিগুলো অ্যালবামের তারিখের
// সীমার মধ্যে আনুমানিক — সিয়াম অ্যাডমিন থেকে ঠিক করে নেবে (ক্যাপশন/তারিখ এডিট করা যায়)।
// DB-তে আসল ছবি যোগ হলে এই নমুনাগুলো আর দেখাবে না।
const G = (id) => 'https://lh3.googleusercontent.com/pw/' + id + '=w800';

const seedPhotos = [
  {
    _id: 'seed-2019-01', title: 'গোলাপি শাড়িতে জ্যোতি', type: 'photo', year: 2019,
    takenAt: '2019-02-28T01:27:00', isSeed: true, status: 'visible',
    url: G('AP1GczN3yixpcO0Qb5Jipg0MK02IFkC0Gp7mQGt6Suu89ZT8I-QWnCWvl3o6jAOR6WuIq0Y1GDH1xJXnyzetqcsc_OFHaWcpPE2rerZEp2bKAv5a_2_bxmpf'),
    caption: 'গোলাপি-সোনালি শাড়িতে, চুলে হলুদ ফুল আর সোনার গয়নায় সাজা জ্যোতি, ঘরের ভেতরে দাঁড়িয়ে',
  },
  {
    _id: 'seed-2021-01', title: 'লাল শাড়িতে হাসিমুখ', type: 'photo', year: 2021,
    takenAt: '2021-11-01T11:00:00', isSeed: true, status: 'visible',
    url: G('AP1GczPkpEhfP8BT8mpOpTyqDTnAojjSlrxsHIIWzRRhOxxtm6BEKFAbGLvpwl9SuI0bDUYJfKXEzGwLjkIAVZwoKePhRBw0HccO37pPFrz7w3F7kZCPTfgs'),
    caption: 'লাল শাড়ি আর বড় রুপালি দুল পরে, হালকা হাসিতে তোলা কাছের সেলফি',
  },
  {
    _id: 'seed-2022-01', title: 'নীল শাড়িতে সেলফি', type: 'photo', year: 2022,
    takenAt: '2022-01-09T15:22:00', isSeed: true, status: 'visible',
    url: G('AP1GczN8kgZ7IqnmOOj9P7lqbJNkWydJY0A-zCW7QGrVYw6byF5MavhImtH55Bhw1bKa1iKhIp8KrU1T9Hi2hf1vj5Gw04v-fCnTTKkKGretXUd-BOeG8M_2'),
    caption: 'নীল শাড়ি আর রুপালি হার পরে, রঙিন ঢেউ-পাড়ের শাড়িতে তোলা সেলফি',
  },
  {
    _id: 'seed-2022-02', title: 'সাদা শাড়িতে দাঁড়িয়ে', type: 'photo', year: 2022,
    takenAt: '2022-11-03T09:54:00', isSeed: true, status: 'visible',
    url: G('AP1GczPzGtVKP8ASooyfN2YJ0Z84rKVPvCvMQOri7j7x70yqDsPGx0yo6umJbhMnRdS3HqtLLgKPccfyS17k2-6m7u06St0Ud8bBdwklrBzSQC7mv_1nSb4L'),
    caption: 'সাদা শাড়িতে গোলাপি-লাল পাড়, মেরুন ব্লাউজ আর হাতে ঘড়ি পরে পুরো দাঁড়িয়ে তোলা ছবি',
  },
  {
    _id: 'seed-2024-01', title: 'চুলে ফুল গুঁজে', type: 'photo', year: 2024,
    takenAt: '2024-02-06T23:26:00', isSeed: true, status: 'visible',
    url: G('AP1GczOSSd0h3wy5GN0iFaepdIvhsan8qDYMZFkX1yYGz7iPauXeGHQ7GY2mM2Df8vDagxyn9Y82BLZe5aYutSEINayJpgwAsuZmPCVkxTZjMe_ZY_JV5iNZ'),
    caption: 'সাদা পোশাকে, চুলে হলুদ আর সাদা ফুল গুঁজে, লাল লিপস্টিকে হাসিমুখের সেলফি',
  },
  {
    _id: 'seed-2024-02', title: 'লাল শাড়িতে ফুল', type: 'photo', year: 2024,
    takenAt: '2024-05-14T14:45:00', isSeed: true, status: 'visible',
    url: G('AP1GczMsflswT6iM57BIRiYyQ3rnDx_fxKJ4XqBH6Vi0zp0Ibrtq9dcFV0nkDZYHdKJKxHly3Tmtt2KuYiHBtJfX5aYeUDKN_kfQuh7DeT5HZDS6C47gCODh'),
    caption: 'লাল শাড়িতে, চুলে লাল-হলুদ ফুল গুঁজে হাসিমুখে — ছবির ওপরে লেখা "She loves flowers"',
  },
  {
    _id: 'seed-2024-03', title: 'লাল শাড়িতে হাসি', type: 'photo', year: 2024,
    takenAt: '2024-05-14T14:46:00', isSeed: true, status: 'visible',
    url: G('AP1GczPUu6TK6ilnW9Vu3Z_Iwa78NDQt30uueNP-vI1xz0UC2wVsztMDXANMow6rHt2WHTpYBKd1jcsPxPzFxyBcveWCl--GNlW2xxhh-TDq_-11L8mV3NWe'),
    caption: 'লাল শাড়িতে, চুলে লাল ফুল, গালে হাত রেখে হাসি — ছবিতে একটি বাংলা লাইন লেখা আছে',
  },
  {
    _id: 'seed-2024-04', title: 'নীল পোশাকে সেলফি', type: 'photo', year: 2024,
    takenAt: '2024-07-15T21:07:00', isSeed: true, status: 'visible',
    url: G('AP1GczOQy14OvW6puRWYSj3WQK5SKCigtDdkry9f4fzdI8mF4EjhMgCneQonXNvIPRdlgOTD1Qtl2OvNjiuI4RIZP_MzR_NDuIrLJz-M0v1CMqCfS4_G1O9x'),
    caption: 'নীল ফুলেল পোশাকে, খোলা চুলে ঘরের ভেতরে তোলা হাসিমুখের সেলফি',
  },
  {
    _id: 'seed-2025-01', title: 'শুয়ে হাসিমুখে', type: 'photo', year: 2025,
    takenAt: '2025-08-29T22:31:00', isSeed: true, status: 'visible',
    url: G('AP1GczMBb5qbZB7SSKVjqDKXbGW-Pcgd4Yc57PArJdDRdDObqdeidZugOzx0ZtuFsemoc7L7X9Jw2FiMqY5hf1Sc9S4jkWIfaamJN2puHhzvPAQOqYrZPHnS'),
    caption: 'গোলাপি হার্ট ছাপের জামা পরে শুয়ে, ক্যামেরার দিকে তাকিয়ে হাসিমুখের সেলফি',
  },
  {
    _id: 'seed-2025-02', title: 'গোলাপি ওড়নায়', type: 'photo', year: 2025,
    takenAt: '2025-10-12T23:32:00', isSeed: true, status: 'visible',
    url: G('AP1GczNhAIrDJ-ZxY-q6DLckgKHpexVzMdQ6efXq2rkSx6kfrVz1888XuOZp678Cnx1oJCQeLLnS7oM94HZkgcUInbpuWp8_BAaJuU5uRAWm9jxHfD4AjJSw'),
    caption: 'গোলাপি ফুলেল ওড়নায় মাথা ঢেকে, সবুজ পর্দার সামনে তোলা হাসিমুখের ছবি',
  },
  {
    _id: 'seed-2026-01', title: 'বাইরে, গাছের সামনে', type: 'photo', year: 2026,
    takenAt: '2026-12-01T13:38:00', isSeed: true, status: 'visible',
    url: G('AP1GczPdCVFK3PRMrZNX5g8nCUqySKgLLaoUU91PvLnjcE3NDYQpfGbqDFzGuNicPFC5UE_wGz4N36Ei7idJJ3_mzTGWUCb_Y_0R4LsWdGiPM2BXuV8oBNo1'),
    caption: 'কালো-নীল-কমলা ওড়না মাথায়, পেছনে সবুজ গাছপালা আর খোলা আকাশের সামনে বাইরে তোলা ছবি',
  },
];

module.exports = seedPhotos;
