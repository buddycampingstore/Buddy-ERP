# Buddy ERP

ระบบหลังบ้านจัดการสินค้า รับเข้า สต็อก WAC ลูกค้า ออเดอร์ และจัดส่ง พร้อมหน้าร้านสาธารณะ ใช้ React, TypeScript, Vite และ Supabase

## เริ่มจากไฟล์ที่เกี่ยวข้อง

- หลังบ้าน `src/main.tsx` → `src/App.tsx` → `src/components/` และ `src/hooks/useAppData.ts`
- หน้าร้าน `shop.html` → `src/shop/`
- ฐานข้อมูลและ RPC `supabase/migrations/`
- อ่านเฉพาะหัวข้อที่เกี่ยวข้องใน [แผนผังระบบ](docs/architecture.md) แล้วตรวจโค้ดปัจจุบันก่อนแก้ อัปเดตคู่มือเมื่อเปลี่ยนเส้นทางข้อมูล กติกาธุรกิจ หรือสัญญา RPC

## กติกาที่ต้องรักษา

- ให้ Supabase RPC เป็นผู้บันทึกการรับเข้า ตัดหรือคืนสต็อก และบันทึกต้นทุนต่อชิ้น ตรวจนิยาม SQL ล่าสุดเมื่อแก้พฤติกรรมเหล่านี้
- จำกัดข้อมูลหน้าร้านไว้ที่ฟิลด์สาธารณะใน `get_storefront_catalog` และ `src/shop/types.ts`
- รันแอปด้วย `npm run dev` ตรวจ TypeScript ด้วย `npm run lint` รันเทสต์ด้วย `npm test` และตรวจ build ด้วย `npm run build` ตามส่วนที่แก้

## งาน UX/UI

สำหรับงานออกแบบ ทำ แก้ หรือรีวิว UX/UI ให้อ่านและใช้ทั้งสามสกิลตั้งแต่เริ่มงาน

- `~/.codex/skills/emil-design-eng/SKILL.md` สำหรับ interaction states, transitions และรายละเอียดคอมโพเนนต์
- `~/.codex/skills/design-taste-frontend/SKILL.md` สำหรับ art direction, typography และ layout
- `~/.codex/skills/impeccable/SKILL.md` สำหรับ usability, accessibility, responsive behavior และ final design review
