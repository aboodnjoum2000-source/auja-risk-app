#!/bin/bash
set -eu
umask 077
BT=../sdk/android-15
JAR=../sdk/android-35/android.jar
mkdir -p classes dex
if [ ! -e sec/sign.p12 ]; then
  openssl rand -hex 32 >sec/pass
  keytool -genkeypair -alias auja -keystore sec/sign.p12 -storetype PKCS12 -storepass:file sec/pass -keypass:file sec/pass -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Al Auja Risk Map, O=Auja, C=PS"
fi
java -jar ../sdk/ecj.jar -1.8 -proc:none -nowarn -encoding UTF-8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d classes Main.java
"$BT/d8" --min-api 26 --lib "$JAR" --output dex classes/ps/auja/risk/*.class
"$BT/aapt2" compile --dir res -o compiled.zip
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -A assets -o unsigned.apk compiled.zip
(cd dex; zip -q -u ../unsigned.apk classes.dex)
"$BT/zipalign" -f 4 unsigned.apk aligned.apk
"$BT/apksigner" sign --ks sec/sign.p12 --ks-pass file:sec/pass --ks-key-alias auja --out Auja-Risk.apk aligned.apk
"$BT/apksigner" verify --verbose Auja-Risk.apk
"$BT/aapt" dump badging Auja-Risk.apk|head -11
