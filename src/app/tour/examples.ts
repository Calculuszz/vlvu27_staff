import type { Message } from "@/lib/messages/schema";
import type { MyMission } from "@/lib/missions/mine";
import type { PartnerProfile } from "@/lib/partner/schema";

// Everything the tour shows is made up. None of it is read or sent anywhere.

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

export const samplePartner: PartnerProfile = {
  pair_id: id(1),
  my_role: "buddy",
  state: "ready",
  alias: "เจ้าหญิงเทปยืด",
  hint: null,
  favorite_foods: null,
  photo: null,
  department: null,
  faculty: null,
  year: null,
  major: null,
  nickname: null,
  full_name: null,
  expectation: null,
  birthday: null,
  locked: [],
  reveal_at: null,
};

const message = (n: number, minute: number, is_mine: boolean, body: string) =>
  ({
    id: id(n),
    body,
    sent_at: `2027-01-13T04:${minute}:00Z`,
    is_mine,
    status: "shown",
    clip_id: null,
    clip_caption: null,
  }) satisfies Message;

export const sampleMessages: Message[] = [
  message(1, 40, false, "เที่ยงนี้กินอะไรดี"),
  message(2, 42, true, "ข้าวมันไก่ใต้ตึก ไปกันไหม"),
  message(3, 43, false, "ไปสิ เดี๋ยวได้ล้อเทปอีกข้างพอดีเลย"),
  message(4, 45, true, "เจอกันเที่ยงสิบนะ"),
];

export const sentMessage = (body: string) => message(5, 46, true, body);

export const sampleMission: MyMission = {
  id: id(1),
  title: "กินข้าวด้วยกันหนึ่งมื้อ",
  details: "นัดวันกับคู่ในแชท\nกินข้าวด้วยกัน ร้านไหนก็ได้\nกลับมากดยืนยันทั้งสองคน",
  kind: "weekly",
  weekNo: 3,
  startsOn: "2027-01-11",
  endsOn: "2027-01-17",
  open: true,
  byMe: false,
  byPartner: true,
  done: false,
  points: 10,
  streakPoints: 5,
};
