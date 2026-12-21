# مشروع أندرويد (Capacitor) — تطبيق المصحف

الموقع نفسه هو جذر الريبو (هو اللي بيتنشر على GitHub Pages). الفولدر ده فيه غلاف أندرويد بس.

## إزاي تبني الـAAB

```bash
# 1. انسخ ملفات الموقع جوه المشروع
rsync -a --delete --no-times ../ ./android/app/src/main/assets/public/

# 2. ابني
cd android
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
./gradlew bundleRelease
```

الـAAB بيطلع في `android/app/build/outputs/bundle/release/app-release.aab`.

## التوقيع

التوقيع بيقرأ من `android/keystore.properties` (مش مرفوع على الريبو). انسخ `keystore.properties.example` وحط فيه بيانات المفتاح.
المفتاح نفسه (`mushaf-upload.jks`) برّه الريبو — من غيره مش هتقدر تنزّل تحديث لنفس التطبيق على جوجل بلاي.

## الأرقام الحالية

- applicationId: `com.tawasol.mushaf`
- versionCode: 1 · versionName: 1.0
- minSdk 22 · targetSdk 36
- الأذونات: INTERNET فقط
