# Akış testi

Gerçek veritabanına dokunmaz; sahte Supabase'e karşı çalışır.

```sh
node test/sahte-supabase.js &
NEXT_PUBLIC_SUPABASE_URL=http://localhost:9999 npx next dev -p 3111 &
PLAYWRIGHT=/opt/npm-tools/node_modules/playwright CHROME=/usr/bin/google-chrome node test/yeni-kayit-akis.js
```
