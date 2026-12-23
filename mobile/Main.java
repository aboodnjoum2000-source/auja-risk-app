package ps.auja.risk;
import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class Main extends Activity {
 private static final String HOST="appassets.androidplatform.net", ORIGIN="https://"+HOST;
 static final String SERVER="https://br-purple-water-bgbygg5y-auja.compute.c-9.eu-central-1.aws.neon.tech";
 boolean local;
 android.app.AlertDialog dialog;
 static boolean online(Uri u){return "https".equals(u.getScheme())&&SERVER.equals("https://"+u.getEncodedAuthority());}
 WebView web;
 ValueCallback<Uri[]> chooser;
 GeolocationPermissions.Callback geo;
 String geoOrigin;
 byte[] output;
 long away;
 boolean picker;
 void toast(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
 static boolean own(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&u.getPort()==-1;}
 static WebResourceResponse denied(){return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",null,new ByteArrayInputStream(new byte[0]));}
 class Local extends WebViewClient {
  final boolean device;
  Local(boolean mode){device=mode;}
  boolean allowed(Uri u){return device?own(u):online(u);}
  @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(v==web&&!device&&r.isForMainFrame())options(true);}
  @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){if(v==web&&!device&&r.isForMainFrame())options(true);}
  @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r){
   Uri u=r.getUrl();
   if(!device&&online(u))return null;
   if(!device||!own(u)){
    String h=u.getHost();
    if(!r.isForMainFrame()&&"https".equals(u.getScheme())&&("orthophotos.geomolg.ps".equals(h)||"server.arcgisonline.com".equals(h)||"a.tile.openstreetmap.org".equals(h)||"b.tile.openstreetmap.org".equals(h)||"c.tile.openstreetmap.org".equals(h)))return null;
    return denied();
   }
   String name=u.getPath();
   if(name==null||!name.matches("/[A-Za-z0-9_.-]*")||name.contains(".."))return denied();
   name=name.equals("/")?"index.html":name.substring(1);
   String mime=name.endsWith(".png")?"image/png":name.endsWith(".js")?"application/javascript":name.endsWith(".css")?"text/css":name.endsWith(".html")?"text/html":name.endsWith(".json")?"application/json":"image/jpeg";
   try{return new WebResourceResponse(mime,mime.startsWith("image")?null:"UTF-8",getAssets().open(name));}catch(Exception ex){return denied();}
  }
  @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
   Uri u=r.getUrl();
   if(allowed(u)&&"/".equals(u.getPath()))return false;
   if(r.isForMainFrame()&&"https".equals(u.getScheme())&&("wa.me".equals(u.getHost())||"www.google.com".equals(u.getHost())||"leafletjs.com".equals(u.getHost()))){
    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ex){toast("تعذر فتح الرابط");}
   }
   return true;
  }
 }
 class Files {
  @JavascriptInterface public void save(String name,String content){
   if(!("auja-backup.json".equals(name)||"auja-risk.geojson".equals(name))||content==null||content.length()>40000000)return;
   runOnUiThread(()->{
    if(output!=null)return;
    try{
     output=content.getBytes(StandardCharsets.UTF_8);picker=true;
     startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,name),41);
    }catch(Exception ex){picker=false;output=null;toast("تعذّر فتح مدير الملفات");}
   });
  }
 }
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  open(false);
 }
 void options(boolean failed){
  if(isFinishing()||isDestroyed()||(dialog!=null&&dialog.isShowing()))return;
  dialog=new android.app.AlertDialog.Builder(this)
    .setTitle(failed?"تعذّر الاتصال بالخادم":local?"نسخة الجهاز":"خارطة العوجا • الخادم")
    .setMessage("نسخة الجهاز مستقلة ولا تتزامن مع الخادم. احفظ تعديلاتك قبل التبديل أو إعادة التحميل.")
    .setPositiveButton(local?"فتح الخادم":"فتح نسخة الجهاز",(d,i)->open(!local))
    .setNeutralButton(failed?"إعادة المحاولة":"إعادة تحميل",(d,i)->open(local))
    .setNegativeButton("إغلاق التطبيق",(d,i)->{finish();})
    .show();
 }
 @Override public void onBackPressed(){
  if(local){options(false);return;}
  web.evaluateJavascript("(function(){var b=document.querySelector('.nav-shade,.quick-panel-heading button,.dock-close');if(b){b.click();return true}return false})()",v->{if(!"true".equals(v))options(false);});
 }
 void open(boolean device){
  WebView old=web;
  local=device;
  web=new WebView(this);
  web.setBackgroundColor(0xfff3f7f9);
  if(Build.VERSION.SDK_INT>=35)web.setOnApplyWindowInsetsListener((v,insets)->{
   android.graphics.Insets pad=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
   v.setPadding(pad.left,pad.top,pad.right,pad.bottom);return WindowInsets.CONSUMED;
  });
  setContentView(web);
  if(old!=null){old.stopLoading();old.removeJavascriptInterface("Auja");old.destroy();}
  if(device)toast("نسخة الجهاز • لا تتزامن مع الخادم");
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
  s.setGeolocationEnabled(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setCacheMode(WebSettings.LOAD_NO_CACHE);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  if(!device)s.setUserAgentString(s.getUserAgentString()+" AujaAndroid/2");
  web.setWebViewClient(new Local(device));
  if(device)web.addJavascriptInterface(new Files(),"Auja");
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onJsPrompt(WebView v,String url,String message,String value,JsPromptResult result){
    if(v!=web||device||!online(Uri.parse(url))||!"auja-export".equals(message))return false;
    new Files().save("auja-risk.geojson",value);result.confirm("");return true;
   }
   @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){
    if(!(device?own(Uri.parse(origin)):online(Uri.parse(origin)))){cb.invoke(origin,false,false);return;}
    if(locationAllowed()){cb.invoke(origin,true,false);return;}
    geo=cb;geoOrigin=origin;
    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,Manifest.permission.ACCESS_FINE_LOCATION},42);
   }
   @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){
    if(chooser!=null)chooser.onReceiveValue(null);
    chooser=result;
    try{picker=true;startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),43);}
    catch(Exception ex){picker=false;chooser=null;result.onReceiveValue(null);}
    return true;
   }
  });
  web.loadUrl((device?ORIGIN:SERVER)+"/");
 }
 boolean locationAllowed(){return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;}
 @Override public void onRequestPermissionsResult(int code,String[] names,int[] results){
  super.onRequestPermissionsResult(code,names,results);
  if(code==42&&geo!=null){geo.invoke(geoOrigin,locationAllowed(),false);geo=null;}
 }
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);picker=false;
  Uri u=result==RESULT_OK&&data!=null?data.getData():null;
  if(u!=null&&!"content".equals(u.getScheme()))u=null;
  if(code==43&&chooser!=null){chooser.onReceiveValue(u==null?null:new Uri[]{u});chooser=null;}
  if(code==41&&output!=null){
   final byte[] bytes=output;output=null;final Uri dest=u;
   if(dest==null){toast("أُلغي الحفظ");return;}
   new Thread(()->{
    try(OutputStream stream=getContentResolver().openOutputStream(dest,"wt")){stream.write(bytes);stream.flush();}
    catch(Exception e){runOnUiThread(()->toast("فشل حفظ الملف"));return;}
    runOnUiThread(()->toast("تم حفظ الملف"));
   }).start();
  }
 }
 @Override protected void onStop(){away=SystemClock.elapsedRealtime();super.onStop();}
 @Override protected void onStart(){super.onStart();if(local&&away!=0&&SystemClock.elapsedRealtime()-away>60000&&!picker)web.reload();away=0;}
 @Override protected void onDestroy(){if(dialog!=null)dialog.dismiss();web.removeJavascriptInterface("Auja");web.destroy();super.onDestroy();}
}
