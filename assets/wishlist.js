/* Wishlist from 食物種草 and 購物種草. Pins use street-level coordinates. */
(function (root) {
  var trip = root.TRIP;
  if (!trip) return;

  var pins = [
    {
      id: "w10",
      n: "藥師的私房紅茶（台南總店）",
      c: "drink",
      ct: "臺南",
      lat: 22.990092,
      lng: 120.198901,
      a: "700臺南市中西區小西門里府前路一段373號",
      tip: "台茶十八號，藥師皇茶",
      links: []
    },
    {
      id: "w11",
      n: "有有1969",
      c: "eat",
      ct: "臺北",
      lat: 25.048975,
      lng: 121.542074,
      a: "104臺北市中山區力行里遼寧街48號",
      tip: "臺北正餐",
      links: []
    },
    {
      id: "w12",
      n: "老江紅茶牛奶 南台總店",
      c: "eat",
      ct: "高雄",
      lat: 22.6311393,
      lng: 120.3002231,
      a: "800高雄市新興區南台路51號",
      tip: "招牌紅茶牛奶。表上寫在前金／新興這一帶，這裡是新興區的南台總店。",
      links: []
    },
    {
      id: "w13",
      n: "老賴茶棧 高雄六合店",
      c: "drink",
      ct: "高雄",
      lat: 22.6315618,
      lng: 120.2980325,
      a: "801高雄市前金區六合二路105號",
      tip: "烏龍太后牛乳+珍珠，烤糖奶蓋紅，老賴紅茶，豆香紅茶+珍珠。喝茶。前金沒有新興店，這間是前金六合店。",
      links: [{ label: "來源", href: "https://www.beauty321.com/post/70576" }]
    },
    {
      id: "w14",
      n: "幕府壽司 五福店",
      c: "eat",
      ct: "高雄",
      lat: 22.6262767,
      lng: 120.3098215,
      a: "800高雄市新興區五福二路30號",
      tip: "高雄幕府壽司。表上在前金／新興，這間是新興五福店。",
      links: []
    },
    {
      id: "w15",
      n: "方師傅點心坊 五福店",
      c: "eat",
      ct: "高雄",
      lat: 22.625275,
      lng: 120.308143,
      a: "800高雄市新興區五福二路33號",
      tip: "表上在前金／新興。這間是新興五福店，不是百貨專櫃。",
      links: []
    },
    {
      id: "w16",
      n: "正義蚵仔麵線（苓雅店）",
      c: "eat",
      ct: "高雄",
      lat: 22.6172944,
      lng: 120.2986692,
      a: "802高雄市苓雅區苓雅二路104號",
      tip: "苓雅店",
      links: []
    },
    {
      id: "w17",
      n: "noseway 迷香人 京站",
      c: "shop",
      ct: "臺北",
      lat: 25.0492344,
      lng: 121.5175276,
      a: "103臺北市大同區承德路一段1號 京站1F",
      tip: "Taipei Current 北釋洋流。臺北另有新光三越 A11 2F，這裡標京站。",
      links: [{ label: "北釋洋流", href: "https://www.noseway.com.tw/products/taipei-current-%E5%8C%97%E9%87%8B%E6%B4%8B%E6%B5%81" }]
    },
    {
      id: "w18",
      n: "郁郁YùYù",
      c: "shop",
      ct: "臺北",
      lat: 25.056677,
      lng: 121.519768,
      a: "103臺北市大同區光能里赤峰街71巷3號一樓",
      tip: "香水。赤峰街門市，和行程裡的郁郁是同一間。",
      links: [{ label: "香水", href: "https://www.yuyuteadaily.com/%E9%A6%99%E6%B0%B4" }]
    },
    {
      id: "w19",
      n: "SHIRO 誠品生活南西",
      c: "shop",
      ct: "臺北",
      lat: 25.052109,
      lng: 121.5206524,
      a: "104臺北市中山區南京西路14號1樓 誠品生活南西",
      tip: "shiro台灣限定。行程會到誠品生活南西，櫃位在 1 樓。另有新光三越 A11。",
      links: [{ label: "台灣限定", href: "https://shiro-shiro.tw/products/kacha-eau-de-parfum?srsltid=AY6E9617_UVnZE_xDf1lTGsgSO5qHeHoY-OoEDCnXdzQsiVgcBGub8d0" }]
    }
  ];

  pins.forEach(function (pin) {
    pin.hoursList = pin.hoursList || [];
    trip.wishlist.push(pin);
  });

  trip.wishGuide = {
    teaNote: "一分糖微冰",
    teas: [
      { n: "坪林手", order: "包種茶，萬壽綠，甘蔗金萱", note: "", href: "https://www.beauty321.com/post/67495" },
      { n: "得正", order: "芝士奶蓋春烏龍/ 焙烏龍鮮奶+珍珠 / 蜜苹苦瓜綠+焙烏龍茶凍/ 青梅春烏龍", note: "據説就是一芳", href: "https://www.beauty321.com/post/68586" },
      { n: "一沐日", order: "粉粿黑糖奶茶，油切蕎麥茶無糖+粉粿，逮丸奶茶，糯米香茶", note: "粉粿和蕎麥出名", href: "https://www.beauty321.com/post/70236" },
      { n: "巃蕪", order: "白桃烏龍+茶凍；葡萄烏龍+蜂蜜+鮮奶；荔枝紅茶+鮮奶+三料；BUBBLE系列", note: "", href: "https://longootea.com/flavor-collection/" },
      { n: "龜記", order: "碎銀普洱鮮奶，紅柚翡翠", note: "7-11有賣蘋果紅萱", href: "https://www.beauty321.com/post/47688" },
      { n: "清心福全", order: "隱藏版（珍珠蜂蜜鮮奶普洱），多多綠/ 烏龍綠", note: "", href: "https://www.beauty321.com/post/69563" },
      { n: "老賴茶棧", order: "烏龍太后牛乳+珍珠，烤糖奶蓋紅，老賴紅茶，豆香紅茶+珍珠", note: "喝茶。高雄前金六合店在地圖上。", href: "https://www.beauty321.com/post/70576" },
      { n: "可不可", order: "春芽冷露無糖加白玉，熟成紅茶", note: "", href: "https://www.beauty321.com/post/69002" },
      { n: "麻古茶坊", order: "金萱拿鐵，紅萱雙Q", note: "", href: "https://www.beauty321.com/post/69828" },
      { n: "春水堂", order: "珍珠奶茶", note: "", href: "https://www.beauty321.com/post/37145" }
    ],
    goods: [
      { n: "noseway", order: "Taipei Current 北釋洋流", note: "京站門市在地圖上。", href: "https://www.noseway.com.tw/products/taipei-current-%E5%8C%97%E9%87%8B%E6%B4%8B%E6%B5%81" },
      { n: "郁郁", order: "", note: "赤峰街門市在地圖上。", href: "https://www.yuyuteadaily.com/%E9%A6%99%E6%B0%B4" },
      { n: "shiro台灣限定", order: "", note: "誠品生活南西 1 樓在地圖上。", href: "https://shiro-shiro.tw/products/kacha-eau-de-parfum?srsltid=AY6E9617_UVnZE_xDf1lTGsgSO5qHeHoY-OoEDCnXdzQsiVgcBGub8d0" },
      { n: "pinscent", order: "", note: "中山店在地圖上。", href: "" },
      { n: "摺叠飲料提袋", order: "", note: "", href: "" },
      { n: "nici小豬豬", order: "", note: "", href: "" }
    ],
    more: [
      { n: "拉拉熊美食地圖", order: "", note: "", href: "https://2xin15.github.io/lala-food/" }
    ]
  };
})(typeof window !== "undefined" ? window : globalThis);
