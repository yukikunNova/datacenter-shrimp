# エビデータセンターの広告準備

ゲームと[宇宙養殖ガイド](https://yukikunnova.github.io/datacenter-shrimp/guide/)は、既定で広告の通信も表示も行いません。AdSenseの所有確認やサイト審査はファイルを作成しただけでは完了しません。ホストのルートは別のリポジトリが管理します。このプロジェクトからは変更しません。

## 現在の確認状況

2026年12月29日、AdSenseで確認したパブリッシャーIDの16桁が、準備済みの `ads.txt`、確認用メタタグ、紹介ページの3点と一致しました。ゲームとガイドは所有確認用の `verify` で配信し、広告スクリプトを読み込みません。Google側のサイト確認と審査は別途必要です。

## アカウントとサイトの確認手順

1. AdMobに使用しているGoogleアカウントで [AdSense](https://adsense.google.com/start/) を開きます。Webサイトの収益化が未設定なら、既存アカウントにコンテンツ向けAdSenseを追加する案内を確認します。新規の重複アカウントは作成しません。[GoogleのAdMob連携手順](https://support.google.com/adsense/answer/6023158?hl=ja) ・ [複数アカウントの扱い](https://support.google.com/adsense/answer/9729?hl=ja)
2. 「アカウント → 設定 → アカウント情報」で、パブリッシャーIDの16桁が [準備したads.txtの2列目](../adsense/ads.txt) と一致するか確認します。このゲームでは既存のAdMobと同じ番号を照合済みです。アカウントを変更する際はWebの管理画面で発行された値に合わせて3ファイルを更新してください。パスワードや認証コードの共有は不要です。[Googleの確認方法](https://support.google.com/adsense/answer/105516?hl=ja)
3. Webのサイト単位で申請します。ゲームのパス `/datacenter-shrimp/` を含むURLは申請に使えません。GoogleはPublic Suffix Listにあるプラットフォームのサブドメインをサイトとして扱い、同リストには `github.io` が含まれます。この組み合わせから、現在のホストでは `yukikunnova.github.io` が登録候補と判断しました。実際の受付可否・審査結果はGoogleの管理画面で確認してください。[登録できるサイト](https://support.google.com/adsense/answer/12170421?hl=ja) ・ [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat) ・ [申込URLの形式](https://support.google.com/adsense/answer/2784438?hl=ja)
4. サイト直下のトップページと確認方法を決めます。2026年12月29日の準備時点では、このホストの `/` と `/ads.txt` は404です。ゲームの配信用ブランチだけを更新しても、この2つのURLには反映されません。Googleはサイト全体を審査します。同じホストにある他の公開ページも対象になり得ます。[サイトをリンクする方法](https://support.google.com/adsense/answer/7584263?hl=ja)

## 申請先の選択

- **現在のホストを利用する場合**　ルート側の変更を別に決めた後、今のトップページが未使用なら、[紹介ページの候補](../adsense/index.html) と [ads.txt](../adsense/ads.txt) を使えます。既存のトップがあるときは、必要に応じて [確認用メタタグ](../adsense/verification.html) をそのheadに差し込みます。メタタグとads.txtはそれぞれ所有確認の選択肢です。ads.txtは推奨で、必須ではありません。既存の `app-ads.txt` はアプリ用の別ファイルです。変更しないでください。[Googleのads.txtガイド](https://support.google.com/adsense/answer/12171612?hl=ja)
- **ゲームだけで管理する場合**　ゲーム専用の独自ドメインを使えば、プロジェクトの配信先自体をドメイン直下にできます。この場合はゲームのindex.htmlと確認用ビルドを利用します。紹介ページでゲームを上書きしないでください。移行時にはシェア・挑戦リンク、検索用URL、Neonの許可元、設定の書き出しと再読込を見直します。ブラウザ保存とランキングの取り下げ用キーは新しいホストへ自動移行しません。[GitHub Pagesのカスタムドメイン](https://docs.github.com/ja/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages)

GitHubは広告を一律には禁止していません。広告が中心の利用や、オンラインビジネス・商取引・商用SaaSのための無料ホスティングには制限があります。ゲームが主役の個人プロジェクトとして扱い、事業化する場合は適したホスティングを検討してください。[GitHubの広告に関する方針](https://docs.github.com/ja/site-policy/acceptable-use-policies/github-acceptable-use-policies) ・ [GitHub Pagesの条件](https://docs.github.com/ja/site-policy/github-terms/github-terms-for-additional-products-and-features)

## 所有確認と広告の有効化

Googleの管理画面でサイトを追加し、確認後に審査をリクエストします。Web用の承認とサイトの「準備完了」を確認したら、**自動広告はオフ**のまま、レスポンシブのディスプレイ広告ユニットを1つ作成します。必要な値はWeb用コードにある `data-ad-client` と `data-ad-slot` です。AdMobのアプリIDやアプリ用広告ユニットIDは使用しません。[ディスプレイ広告の作成](https://support.google.com/adsense/answer/9274025?hl=ja) ・ [コードとサイズ](https://support.google.com/adsense/answer/9183363?hl=ja)

広告を有効にする前にAdSenseの「プライバシーとメッセージ」で配信地域に応じた同意管理を確認します。EEA・英国・スイスでのパーソナライズド広告にはGoogle認定のCMPが必要です。ゲーム側に置いた[プライバシー説明](https://yukikunnova.github.io/datacenter-shrimp/guide/privacy.html)と実際の配信設定、同意の変更方法、利用する事業者を合わせてください。[GoogleのCMP要件](https://support.google.com/adsense/answer/13554020?hl=ja) ・ [必須の開示事項](https://support.google.com/adsense/answer/1348695?hl=ja)

以下は配信作業者向けです。環境変数はビルドを実行するプロセスに設定します。通常のビルドは確認タグも外すので、サイト確認中の更新には次のコマンドを使ってください。照合済みのメタタグからクライアントIDを読み込み、ads.txtの値と検査します。

```sh
ADSENSE_MODE=verify ADSENSE_CLIENT="$(sed -n 's/.*content="\(ca-pub-[0-9]*\)".*/\1/p' adsense/verification.html)" npm run build
```

| ADSENSE_MODE | 必要な値 | 結果 |
| --- | --- | --- |
| 未設定または `off` | なし | 確認タグと広告コードを含めない |
| `verify` | `ADSENSE_CLIENT` | 照合済みの確認メタタグのみ |
| `live` | `ADSENSE_CLIENT` と `ADSENSE_SLOT` | 確認タグと指定した3記事の手動広告枠 |

`npm run build` で作った `dist/` だけを `gh-pages` に配信します。WebのIDと準備したads.txtが不一致ならビルドは失敗します。この検査はGoogle側の本人確認・サイト審査の代わりにはなりません。既定の `off` へ戻してビルドし直せば、ゲーム側の配信を止められます。

## 表示場所

- AdSense の手動枠は、決算と契約・飼育と自動化・完済への道の本文中に各1枠だけ。「広告」と明記します。初回案内・ゲームの操作画面・図鑑・プライバシー説明・シェア画像には配信しません。ゲーム内の決算画面からは希望した人だけが別タブで記事に移動します。ゲーム内へのオーバーレイ、広告の自動更新、強制視聴、クリック報酬は実装していません。[ゲーム画面の扱い](https://support.google.com/adsense/answer/23921?hl=ja) ・ [広告とゲームの距離](https://support.google.com/adsense/answer/2768340?hl=ja) ・ [プレースメントのポリシー](https://support.google.com/adsense/answer/1346295?hl=ja)
- ゲームに関連する直接協賛を別途受けた場合のみ、`src/sponsor-config.json` に広告主名 `name`、HTTPSの `link`、`sponsors/company.png` 形式の `image` を設定します。ファイル名は英数字・ハイフン・アンダースコア、`public/sponsors/` 以下に横3対縦1の静止画PNGまたはJPEGを配置します。設定が `{}` のとき、画像が壊れているときは枠が消えます。
- 直接協賛も開業ガイド中と初日、タイムアタックでは非表示。2日目以降の決算の末尾、または幅1680px・高さ800px以上、横縦比1.7以上でマウス操作が可能なPCの地図の外側を使います。

## 検証

`npm test`、`npm run guide`、`npm run banners`、`npm run article-ads` を使用します。表示例は [スマホの攻略記事](qa/article-banner-390.png)、[PCの攻略記事](qa/article-banner-1366.png)、[スマホの直接協賛](qa/banner-phone.png)、[PCの直接協賛](qa/banner-rail.png) です。すべてローカルのテスト表示です。配信設定を模した試験ビルドは `output/playwright/` に隔離し、広告配信サーバーへの接続はブラウザ側で遮断します。試験ビルドは公開しないでください。
