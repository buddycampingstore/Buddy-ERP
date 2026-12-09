# โครงสร้างระบบ Buddy ERP

## จุดเข้าและทางเดินข้อมูล

Buddy ERP ใช้ Vite สร้าง React/TypeScript สองหน้า ทั้งสองหน้าเรียก Supabase จากเบราว์เซอร์และใช้ Postgres ชุดเดียวกัน

| หน้า | จุดเข้า | ทางเดินข้อมูล |
| --- | --- | --- |
| หลังบ้าน `/` | [index.html](../index.html) → [src/main.tsx](../src/main.tsx) | `AuthGate` ตรวจ session จาก Supabase Auth แล้วจึง mount `App` ซึ่งส่งข้อมูลและตัวเรียก mutation จาก `useAppData` ให้แต่ละแท็บ |
| หน้าร้าน `/shop` | [shop.html](../shop.html) → [src/shop/main.tsx](../src/shop/main.tsx) | `StorefrontPage` เรียก `useStorefrontCatalog` ซึ่งอ่านแค็ตตาล็อกผ่าน `get_storefront_catalog()` ด้วย client สำหรับหน้าร้าน |

[Vite](../vite.config.ts) build ทั้งสองหน้า ส่วน [Vercel](../vercel.json) rewrite `/shop` ไป `/shop.html` ตอนรัน Vite ในเครื่องเปิด `/shop.html` ได้โดยตรง

ทั้งสองหน้าใช้ Tailwind และสไตล์ร่วมใน `src/index.css` หน้าร้านโหลด `storefront.css` เพิ่ม [สไตล์ร่วม](../src/index.css) · [สไตล์หน้าร้าน](../src/shop/storefront.css)

## หลังบ้าน

[App.tsx](../src/App.tsx) เปิดหน้าแรกที่ภาพรวมและ lazy-load คอมโพเนนต์ของแต่ละแท็บ [useAppData.ts](../src/hooks/useAppData.ts) เริ่มโหลดภาพรวม สินค้า รับเข้า และออเดอร์พร้อมกัน การเข้าแท็บเรียก `ensure*Loaded` เมื่อข้อมูลส่วนนั้นยังต้องโหลด ข้อมูลหลังบ้านที่ render อยู่ใน React state ส่วน Supabase เป็นแหล่งข้อมูลหลัก

| งาน | เริ่มที่ | ข้อมูลจาก Supabase |
| --- | --- | --- |
| แดชบอร์ด | [DashboardView.tsx](../src/components/DashboardView.tsx) | `get_dashboard_summary(p_month)` คืนยอดขาย กำไร รับเข้า สต็อก และข้อมูลกราฟ |
| สินค้า | [ProductsView.tsx](../src/components/ProductsView.tsx) | `get_products_payload()` อ่านสินค้าในรายการหลัก ส่วน `get_archived_products()` โหลดแยกเมื่อเปิดรายการที่ซ่อน |
| รับเข้า | [PurchaseView.tsx](../src/components/PurchaseView.tsx) | `get_purchase_page()` อ่านล็อตพร้อมรายการย่อย และ `add_purchase_batch()` บันทึกรับเข้า |
| ออเดอร์ ลูกค้า จัดส่ง | [OrdersView.tsx](../src/components/OrdersView.tsx) | `get_orders_page()` คืนออเดอร์ รายการย่อย ข้อมูลจัดส่ง และจำนวนทั้งหมด ลูกค้าอ่านและแก้ผ่านตาราง `customers` |

- ออเดอร์และรับเข้าโหลดทีละ 50 รายการเป็นค่าเริ่มต้น ออเดอร์ค้นและกรองสถานะบนฐานข้อมูล แล้วเริ่มโหลดใหม่จากหน้าแรก ผลลัพธ์จาก `loadOrdersPage` ใช้ลำดับคำขอเพื่อกันผลเก่ามาทับผลใหม่
- ตอนรับเข้า hook โหลดสินค้า หน้ารับเข้าหน้าแรก และภาพรวมใหม่ ตอนสร้างหรือแก้ออเดอร์จะโหลดสินค้า หน้าออเดอร์แรกตามตัวกรองล่าสุด และภาพรวมใหม่ เมื่อ RPC บันทึกสำเร็จแล้ว แต่โหลดข้อมูลล่าสุดไม่ได้ ระบบจะแสดงข้อผิดพลาดในส่วนที่โหลดไม่ได้ ปุ่มลองใหม่เรียกเฉพาะการอ่านข้อมูลส่วนนั้น
- คู่มือเริ่มใช้งานในแอปไล่จากแบรนด์ → รุ่น → สี/SKU → รับเข้า → ขาย คำนวณจากสิ่งที่มีในข้อมูลปัจจุบัน [setupProgress.ts](../src/lib/setupProgress.ts)
- เมื่อแก้รูปแบบผลลัพธ์ RPC ให้ตรวจ SQL, ตัวแปลง payload ใน hook และ [src/types.ts](../src/types.ts) คู่กัน

## แค็ตตาล็อกและรูปสินค้า

- สินค้าเรียงตาม `brands` → `models` → `variants` โดย variant คือสี/SKU ที่มีราคาและสต็อกของตัวเอง `models.description` ใช้เก็บสเปกและส่งให้หน้าร้าน
- การเพิ่มหรือแก้ข้อมูลสินค้าใช้ PostgREST ผ่าน `useAppData` ส่วนการซ่อนหรือคืนสินค้าใช้ `archive_*` และ `restore_*` การซ่อนหรือคืนแบรนด์หรือรุ่นส่งผลถึงรายการลูก การคืน variant เปิดใช้รุ่นและแบรนด์แม่ด้วย ประวัติรับเข้าและออเดอร์ใช้ snapshot ชื่อแบรนด์ รุ่น และสี [SQL คืนสินค้า](../supabase/migrations/202607080004_restore_archived_products.sql) · [SQL ซ่อนแบรนด์](../supabase/migrations/202607080005_fix_archive_brand_ambiguous_column.sql)
- รูปเก็บเป็น URL ที่รุ่นหรือ variant การอัปโหลดใช้ bucket `product-images` และบันทึก public URL ในแถวสินค้า Payload ของหลังบ้านและหน้าร้านคืน `null` แทนค่ารูปเดิมที่เป็น `data:` เพื่อจำกัดขนาดข้อมูล [SQL รูปและรายละเอียดสินค้า](../supabase/migrations/202607130001_model_description.sql)

## รับเข้าและ WAC

- `add_purchase_batch` บันทึกหัวล็อตและรายการสินค้า แล้วกระจายค่าขนส่งขาเข้าและค่าใช้จ่ายอื่นเท่ากันต่อหน่วยทั้งล็อต ต้นทุนเฉลี่ยถ่วงน้ำหนักใหม่ (`variants.current_wac`) คือ `(จำนวนเดิม × WAC เดิม + จำนวนรับเข้า × ต้นทุนต่อหน่วยรวมค่าใช้จ่าย) ÷ จำนวนรวม` ปัดเป็นสองตำแหน่ง
- รับเข้าหนึ่งชิ้นจะเพิ่มหนึ่งแถวใน `stock_items` สถานะ `in_stock` พร้อม `batch_id` และ `wac_cost` เท่ากับ WAC ใหม่ของ variant ณ ล็อตนั้น SQL เก็บ `variants.qty_in_stock` เป็นยอดสรุป และ `sync_variant_stock` นับจากชิ้นที่ยังเป็น `in_stock` [SQL รับเข้า](../supabase/migrations/202607050002_purchase_snapshot_fast_lists.sql) · [SQL โครงสร้างและฟังก์ชันฐาน](../supabase/migrations/202606300001_initial_buddy_erp.sql)
- `get_products_payload()` คืนจำนวนและ WAC ระดับ variant ส่วน `normalizeProductsPayload` คำนวณมูลค่าใน `stockSummary` จาก `qty_in_stock × current_wac` เมื่อ payload ไม่มี `stock_summary` รายการหลังบ้านใช้ยอดรวมระดับ variant ในการแสดงผล

## ออเดอร์ การจัดส่ง และกำไร

- ฟอร์มออเดอร์ส่งรายการแบบ `variant_id`, `qty`, ราคาต่อชิ้น และส่วนลดต่อชิ้น `create_order` เลือก `stock_items` แบบเข้าก่อนออกก่อนตาม `created_at, id` พร้อมล็อกแถว ทำเครื่องหมาย `sold` และสร้าง `order_items` หนึ่งแถวต่อชิ้นตั้งแต่เปิดบิล ต้นทุนขาย `wac_at_sale` มาจาก `stock_items.wac_cost` ขณะที่ฟอร์มแสดงประมาณการจาก `variant.current_wac` [SQL สร้างออเดอร์](../supabase/migrations/202607040001_performance_stock_summary.sql)
- `update_order` คืนชิ้นเดิม ล้างรายการเดิม แล้วตัดใหม่ในธุรกรรมเดียว หากสต็อกไม่พอ ธุรกรรมจะย้อนกลับ SQL นับสต็อกใหม่ทั้ง variant เดิมและใหม่ เก็บเลขติดตามกับเวลานัดเดิม และอัปเดตสถานะจัดส่ง ส่วน `delete_order` คืนสต็อกก่อนลบออเดอร์ [SQL แก้ออเดอร์](../supabase/migrations/202607080003_update_order.sql) · [SQL ลบออเดอร์](../supabase/migrations/202607030001_harden_data_integrity.sql)
- `update_order_status` จับคู่ `pending` หรือ `confirmed` กับสถานะจัดส่ง `pending`, `shipped` กับ `dispatched` และ `delivered` กับ `delivered` เมื่อ `update_delivery` รับสถานะจัดส่ง จะอัปเดตสถานะออเดอร์กลับด้วย `pending` ฝั่งจัดส่งจับคู่กลับเป็น `confirmed` ฟอร์มส่งฟิลด์ `status` เมื่อผู้ใช้เปลี่ยนสถานะจัดส่ง การแก้เลขพัสดุหรือเวลานัดเพียงอย่างเดียวจะคงสถานะออเดอร์เดิม [SQL จับคู่สถานะ](../supabase/migrations/202606300001_initial_buddy_erp.sql) · [SQL อัปเดตสถานะ](../supabase/migrations/202607030001_harden_data_integrity.sql)
- รายได้ต่อออเดอร์คือผลรวม `final_price` บวกค่าส่งที่เก็บจากลูกค้า ลบส่วนลดระดับออเดอร์ กำไรคือผลรวมกำไรต่อชิ้น บวกค่าส่งที่เก็บ ลบค่าส่งจริงและส่วนลดระดับออเดอร์ ค่าใช้จ่ายรับเข้าอยู่ใน WAC แล้ว ยอดรับเข้าบนแดชบอร์ดแสดงแยกจากกำไร [สูตรฝั่ง TypeScript](../src/lib/finance.ts) · [สูตรแดชบอร์ดใน SQL](../supabase/migrations/202607050001_paginated_payloads.sql)

## สิทธิ์และหน้าร้านสาธารณะ

- หลังบ้านใช้ Supabase Auth แบบอีเมลและรหัสผ่าน [AuthGate.tsx](../src/components/AuthGate.tsx) เป็นด่าน session ฝั่ง UI ส่วน RLS และ `is_store_user()` คุมสิทธิ์ข้อมูล ตาม migration เมื่อ `app_users` ว่างจะอนุญาตบัญชีที่ล็อกอิน เมื่อมีสมาชิกแล้วจะตรวจ `auth.uid()` กับตารางนี้ [SQL สิทธิ์หลังบ้าน](../supabase/migrations/202607030001_harden_data_integrity.sql)
- หน้าร้านใช้ [client แยก](../src/shop/supabaseClient.ts) ที่ปิดการเก็บและรีเฟรช session แค็ตตาล็อกเปิดอ่านผ่าน `get_storefront_catalog()` ซึ่งเป็น `SECURITY DEFINER` ที่เปิดให้ `anon` ขอบเขตข้อมูลสาธารณะจึงอยู่ที่คอลัมน์ที่ระบุใน SQL ให้จำกัดไว้ที่ชื่อ รุ่น รายละเอียด สี รูป ราคา และยอดสต็อกที่ใช้แสดงในหน้า [SQL แค็ตตาล็อกสาธารณะ](../supabase/migrations/202607130002_storefront_catalog.sql) · [ชนิดข้อมูลหน้าร้าน](../src/shop/types.ts)
- [StorefrontPage.tsx](../src/shop/StorefrontPage.tsx) รวมสีตามรุ่นและกรองแค็ตตาล็อกฝั่งเบราว์เซอร์ รองรับลิงก์ `#p=<modelId>` และบันทึกรายการโปรดใน `localStorage` ของเครื่องนั้น ช่องทางสั่งซื้อพาผู้ชมไปติดต่อร้านทาง Facebook

## รันและตรวจสอบงาน

- ติดตั้งด้วย `npm ci` และรัน `npm run dev` ที่พอร์ต 3000 ใช้ [ตัวอย่าง env](../.env.example) สำหรับ `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` ในเครื่องและ Vercel ตาม [README](../README.md)
- สำหรับฐานข้อมูลใหม่หรือสภาพแวดล้อมทดสอบ ให้ใช้ SQL ตามลำดับชื่อไฟล์ใน [migrations](../supabase/migrations/) เพราะฟังก์ชันชื่อเดิมอาจถูกแทนที่ในไฟล์หลัง รายละเอียดในคู่มือนี้ยึดตามสถานะใน repo
- JSON backup ที่ README กล่าวถึงเป็นพฤติกรรมเดิม ในซอร์สปัจจุบัน `restore_backup` และ `clear_store_data` อยู่ใน SQL เท่านั้น migration ที่เพิ่ม `models.description` ระบุว่าการ restore จะทิ้งค่าในฟิลด์นี้ [SQL เพิ่ม description](../supabase/migrations/202607130001_model_description.sql)
- `npm run lint` ตรวจ TypeScript, `npm test` รัน Vitest และ `npm run build` สร้างทั้งสองหน้า เทสต์ปัจจุบันครอบคลุม [ตัวแปลง payload](../src/hooks/useAppData.test.ts), [สูตรการเงิน](../src/lib/finance.test.ts) และ [ลำดับเริ่มใช้งาน](../src/lib/setupProgress.test.ts) หากเปลี่ยน SQL ให้ทดสอบ RPC ที่แก้กับฐานข้อมูลทดสอบด้วย
