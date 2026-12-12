# NEXUS للويندوز

تطبيق ويندوز لسيستم NEXUS (https://srv2142320.hstgr.cloud/me/).

- البريد (AI Mailbox) بيفتح في شباك لوحده فيه زرار «رجوع لـ NEXUS».
- التطبيق بيفضل شغال جنب الساعة عشان إشعارات الطوارئ توصل، حتى لو الشباك مقفول.
- بيحدّث نفسه لوحده من فرع `updates` في المستودع ده.

## إصدار نسخة جديدة

1. غيّر رقم الإصدار في 3 أماكن: `package.json` و`installer.nsi` (`VER` و`VIProductVersion`) و`build/afterPack.js`.
2. ابني التطبيق: `npm ci && npx electron-builder --win --x64 --dir`
3. اعمل ملف التثبيت: `makensis installer.nsi`. الملف بيطلع في `dist/NEXUS-Setup-X.Y.Z.exe`.
4. على فرع `updates`: حط ملف `NEXUS-Setup-X.Y.Z.exe`، وحدّث `latest.json` بالإصدار واسم الملف والحجم والـ sha256، واعمل commit وpush عادي.

كل الأجهزة هتلاقي التحديث لوحدها، أول ما البرنامج يفتح أو كل 6 ساعات.
