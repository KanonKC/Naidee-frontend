import type { Metadata } from "next";
import { FoodView } from "@/components/food/food-view";

export const metadata: Metadata = {
    title: "ไหนดี | แผนที่ของกินกรุงเทพฯ",
    description: "หาร้านอาหาร ขนม และเครื่องดื่มใกล้คุณบนแผนที่ พร้อมตัวกรองหมวดหมู่และร้านใกล้ BTS/MRT"
};

export default function FoodPage() {
    return <FoodView />;
}
