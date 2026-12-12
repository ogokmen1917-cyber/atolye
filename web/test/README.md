# Akış testleri

Gerçek veritabanına dokunmaz; sahte Supabase'e karşı çalışır.

```sh
node test/sahte-supabase.js &
NEXT_PUBLIC_SUPABASE_URL=http://localhost:9999 npx next dev -p 3111 &
export PLAYWRIGHT=/opt/npm-tools/node_modules/playwright CHROME=/usr/bin/google-chrome
node test/yeni-kayit-akis.js   # Yeni Kayıt
node test/satis-akis.js        # İş Listesi, Sipariş Detay, Survey, Hakediş, Müşteri
node test/hakedis-akis.js      # Hakediş kalemleri
```

İki test aynı sahte sunucunun kaydını okur; her çalıştırmadan önce sahte sunucuyu yeniden başlat.
