# guitar-chord-player
YouTubeの再生位置に合わせてギターのコードと指板図を表示する楽器演奏アプリ。

コードに合わせたギター音（初期オフ）と、0.5・0.75・1・1.5・2倍速での練習に対応。

音源の出典と利用条件は [音源クレジット](assets/guitar/CREDITS.txt) を参照。

回帰テスト: `node --test tests/*.test.cjs`（Node.js標準機能のみ）。
公開バージョン検査の回帰テスト: `python3 -m unittest discover -s tests -p "*_test.py"`。
