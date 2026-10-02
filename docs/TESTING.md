# نتائج التحقق

تاريخ الاختبار: 2026-09-30T16:44:46.637Z

- بناء الواجهة: نجح.
- فحص TypeScript: نجح.
- فحوص الخادم والصلاحيات والاستمرار: 59 فحصًا، جميعها نجحت.
- اختبار المتصفح والتثبيت الفعلي على الهواتف: لم يكتمل؛ متصفح الاختبار غير متوفر وحُجب تنزيله في البيئة.
- النشر على استضافة خارجية: لم يتم.

## ما جرى التحقق منه

- Original 40 features imported on first boot
- Visitors receive no administration data
- Original geometry and properties preserved
- ChatGPT headers cannot grant administrator access
- Guest feature writes blocked
- Incorrect password rejected
- Independent admin login works
- Session is HttpOnly and SameSite
- Owner can create a read-only user
- Submitted role escalation ignored
- Viewer writes denied at /api/data
- Viewer writes denied at /api/users
- Viewer writes denied at /api/maps
- Viewer writes denied at /api/backups
- Viewer writes denied at /api/import-original-map
- Viewer writes denied at /api/import-geojson
- Viewer DELETE denied
- Viewer PATCH denied
- Administrator can create an area
- Risk calculated by server as 4×5=20
- Unclosed polygon rejected
- Invalid coordinate rejected
- Owner can change visibility
- Hidden feature filtered on server
- Owner can edit geometry
- Owner can create a separate map
- Private map cannot be read by visitors
- GeoJSON import handles areas and points
- Invalid import rejected as a whole
- Invalid batch caused no partial writes
- Manual map backup works
- Soft delete works
- Deleted item retained for recovery
- Backup restore works
- Restore recovers deleted map features
- Restoring a second map does not alter original map
- Unassessed source metadata editable without invented score
- Viewer can be disabled
- Disabled user session revoked
- Forged session cannot authenticate
- Cross-origin writes rejected
- Missing-origin writes rejected
- Automatic full database backup exists
- Data and session persist after server restart
- Second map persists after restart
- PWA manifest served
- Service worker built with static assets and excludes API cache

تحديث 02-10-2026: فحوص خصوصية الأحداث والصلاحيات والإحداثيات ونوع الطاقم واستمرارها بعد إعادة التشغيل، ونص المشاركة والرموز القديمة وخيارات السياق الميداني. فحص واجهة نسخة الاختبار المحلية بالمتصفح تعذر بسبب حظر localhost في المتصفح المتاح؛ فحوص الخادم والبناء نجحت.
