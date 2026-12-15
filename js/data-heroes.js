/* 主人公ラダー（金額の小さい順）。金額・注記は inventory / brief に準拠。 */
(function () {
  var MOF = 'https://www.mof.go.jp/public_relations/finance/202603/202603c.html';
  window.POP_JP = 123000000;   // 約1.23億人
  window.POP_TOKYO = 14000000; // 約1,400万人

  window.HEROES = [
    { id: 'uragane', q: '使途を書けないお金、どう使う？', name: '裏金（不記載総額）', short: '裏金（不記載総額）',
      budget: 579490000, secret: true, gov: false,
      notes: ['政治資金収支報告書への不記載の総額。2018〜2022年・85人分（立件された3名分を除く）。2024年2月に公表された調査の数字です。',
              'このモードで精算すると、使途非公開を表現するため、レシートとシェア画像が黒塗り仕様になります。'],
      sources: [{ t: '2024年2月公表の調査結果（報道各社）' }] },

    { id: 'jumbo', q: 'もし10億円当たったら、何に使う？', name: '年末ジャンボ（1等＋前後賞）', short: '年末ジャンボ',
      budget: 1000000000, secret: false, gov: false, tutorial: true,
      notes: ['チュートリアル。1等と前後賞を合わせた当せん金の合計はおよそ10億円（概数。回により異なります）。まずはここで操作を覚えましょう。'],
      sources: [] },

    { id: 'kimitsu', q: '領収書のいらないお金、どう使う？', name: '官房機密費（年額）', short: '官房機密費',
      budget: 1461650000, secret: true, gov: true,
      notes: ['正式名称は内閣官房報償費。年14億6,165万円で、2002年度から同額が計上されています。',
              '領収書不要・使途非公開が制度上の扱いです。政権を問わず続いてきた制度で、このモードの黒塗りレシートは制度の性質を表現するギミックです。'],
      sources: [{ t: '内閣官房報償費の予算計上額（公表資料）' }] },

    { id: 'expo', q: '万博の予算、使い切ってみる？', name: '大屋根リング（建設費）', short: '大屋根リング',
      budget: 34400000000, secret: false, gov: false,
      notes: ['建設費344億円（報道ベース）。',
              '万博の会場建設費全体は「最大2,350億円（2023年試算・解体費込み）」で別の数字です。2026-12-04 の会計検査院報告では、2025年度末までの支出は約2,028億円、国費負担は計1,565億円。'],
      sources: [{ t: '会計検査院報告（2026-12-04、時事通信経由）', u: 'https://news.infoseek.co.jp/article/jiji_2026120404322/' }] },

    { id: 'olympics', q: '大会の予算1.4兆円、何に使える？', name: '東京オリンピック・パラリンピック（総経費）', short: '東京五輪',
      budget: 1423800000000, secret: false, gov: false,
      notes: ['大会組織委員会の最終報告（2022-06）による1兆4,238億円。内訳は組織委6,404億円・東京都5,965億円・国1,869億円。',
              '会計検査院の集計では1兆6,989億円（組織委の範囲外の国費2,803億円を含む）。定義によって数字が変わります。'],
      sources: [{ t: 'スポーツ庁 東京2020大会経費', u: 'https://www.mext.go.jp/sports/b_menu/sports/mcatetop08/list/1372060_00003.htm' }] },

    { id: 'shoshika', q: '子どものための3.6兆円、どう使う？', name: '少子化対策（年3.6兆円規模）', short: '少子化対策',
      budget: 3600000000000, secret: false, gov: true, per: '年',
      notes: ['政府「こども未来戦略」（2023-12 閣議決定）の加速化プランで、2028年度までに実施する追加対策の年間規模です。1つの予算科目の額ではありません。',
              '内訳：支援金 約1兆円＋歳出改革 約1.1兆円＋既定予算活用 約1.5兆円。'],
      sources: [{ t: 'こども未来戦略（2023-12 閣議決定）' }] },

    { id: 'kodomo', q: '子育て支援のお金、どこに届ける？', name: 'こども家庭庁（令和8年度）', short: 'こども家庭庁',
      budget: 7495600000000, secret: false, gov: true,
      notes: ['令和8年度予算7兆4,956億円は、一般会計と子ども・子育て支援特別会計の合計です。一般会計のみだと4兆2,795億円。',
              '少子化対策（加速化プラン）と内容が重なっています。'],
      sources: [{ t: '令和8年度 こども家庭庁予算' }] },

    { id: 'boei', q: '国を守るお金で、何が買える？', name: '防衛省（令和8年度 防衛関係予算）', short: '防衛省',
      budget: 9035300000000, secret: false, gov: true,
      notes: ['令和8年度 防衛関係予算 9兆353億円。うち防衛力整備計画対象経費は8兆8,093億円。'],
      sources: [{ t: '財務省「令和8年度 防衛関係予算について」', u: 'https://www.mof.go.jp/public_relations/finance/202605/202605g.html' }] },

    { id: 'tokyo', q: '都のお金で何ができるかな？', name: '東京都（令和8年度 一般会計）', short: '東京都',
      budget: 9653000000000, secret: false, gov: true, pop: 14000000, popLabel: '都民',
      notes: ['令和8年度 一般会計 9兆6,530億円（2026-01-30 予算案発表、5年連続で過去最大）。',
              '「配る」ボタンは都民（約1,400万人）基準になります。'],
      sources: [{ t: '東京都 令和8年度予算案発表', u: 'https://tokyodouga.metro.tokyo.lg.jp/rqsx2ljclrw.html' }] },

    { id: 'yanai', q: '柳井正の資産で何が買える？', name: '柳井 正（資産）', short: '柳井 正',
      budget: 10300000000000, secret: false, gov: false,
      notes: ['Forbes 日本長者番付2026の2位。650億ドル（約10兆3,000億円）。',
              '2026-05-22 時点の株価・為替によるスナップショットです。個人資産は日々変動します。'],
      sources: [{ t: 'Forbes 日本長者番付2026（マピオン転載）', u: 'https://www.mapion.co.jp/news/release/000000334.000017289-all/' }] },

    { id: 'son', q: '孫正義の資産、使い切れる？', name: '孫 正義（資産）', short: '孫 正義',
      budget: 12700000000000, secret: false, gov: false,
      notes: ['Forbes 日本長者番付2026の1位。800億ドル（約12兆7,000億円）。',
              '2026-05-22 時点の株価・為替によるスナップショットです。個人資産は日々変動します。'],
      sources: [{ t: 'Forbes 日本長者番付2026（マピオン転載）', u: 'https://www.mapion.co.jp/news/release/000000334.000017289-all/' }] },

    { id: 'gates', q: 'ビル・ゲイツのお金で何が買える？', name: 'ビル・ゲイツ（資産）', short: 'ビル・ゲイツ',
      budget: 15000000000000, secret: false, gov: false,
      notes: ['Neal.fun「Spend Bill Gates\' Money」と同じ設定の1,000億ドル。円換算は1ドル＝150円の目安です。',
              '実際の資産額は変動します。'],
      sources: [{ t: 'Neal.fun Spend Bill Gates\' Money', u: 'https://neal.fun/spend/' }] },

    { id: 'mhlw', q: '年金・医療のお金、使い切れる？', name: '厚生労働省（令和8年度）', short: '厚生労働省',
      budget: 35043300000000, secret: false, gov: true,
      notes: ['令和8年度 一般会計 35兆433億円（社会保障関係費 34兆7,088億円＋その他）。',
              '政府全体の社会保障関係費（39兆559億円）とは別の数字です。'],
      sources: [{ t: '厚生労働省 令和8年度予算案の概要', u: 'https://www.mhlw.go.jp/wp/yosan/yosan/26syokanyosan/dl/01-01.pdf' }] },

    { id: 'kokka', q: '国のお金で何ができるかな？', name: '日本の国家予算（令和8年度 一般会計）', short: '国家予算',
      budget: 122309200000000, secret: false, gov: true,
      notes: ['令和8年度一般会計 122兆3,092億円。2025-12-26 閣議決定、2026-02-20 国会提出。'],
      sources: [{ t: '財務省「令和8年度予算について」', u: MOF }] },

    { id: 'musk', q: 'マスクの資産、使い切れる？', name: 'イーロン・マスク（資産）', short: 'イーロン・マスク',
      budget: 150000000000000, secret: false, gov: false, boss: true,
      notes: ['Neal.fun の派生ページと同じ「1兆ドル」のスナップショット設定。円換算は1ドル＝150円の目安です。',
              '個人資産の評価額は変動が大きく、実際の数字ではありません（裏ボス）。'],
      sources: [{ t: 'Neal.fun（派生ページの設定）', u: 'https://neal.fun/spend/' }] },

    { id: 'access', q: 'みんなのアクセスで貯まったお金、使い切れる？', name: 'このサイトのアクセス数 × 10,000円', short: 'アクセス数×1万円',
      budget: 10000, secret: false, gov: false, dynamic: true,
      notes: ['このサイトの累計アクセス数 × 10,000円が予算です。アクセスが増えると、この予算も増えます。',
              'アクセス数はGoatCounterで計測しています。読み込み直後の表示は仮の額で、取得でき次第いまの額に切り替わります。'],
      sources: [] }
  ];
})();
