import Image from "next/image";
import { FirstToday } from "@/components/first-today";
import { Leaving } from "@/components/leaving";
import { OfflineStrip } from "@/components/offline-strip";
import { Opening } from "@/components/opening";
import { heart, smile } from "@/components/pixel-art";
import { Cassette } from "@/components/state-screen";
import { Paper, wideColumn } from "@/components/ui";
import { ProfileMenu } from "./notifications/profile-menu";
import type { Better } from "./system-link";
import { SystemTicket } from "./system-ticket";

/** What is new in one of the systems, on its ticket. */
export function Tag({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`-ml-[5px] inline-block px-3.5 py-2 text-sm leading-[22px] font-bold ${className}`}
    >
      {children}
    </span>
  );
}

const object = "absolute h-auto max-w-none drop-shadow-[0_3px_3px_#3a223059]";

/** The front page. The tour shows it too, with examples in place of the data. */
export function Overview({
  photo,
  name,
  pager,
  reminders,
  buddyAddress,
  buddyTag,
  careTag,
  latest,
  children,
}: {
  photo: React.ReactNode;
  name: React.ReactNode;
  pager: React.ReactNode;
  reminders?: React.ReactNode;
  /** See SystemLink. */
  buddyAddress?: Promise<Better>;
  buddyTag: React.ReactNode;
  careTag: React.ReactNode;
  latest: React.ReactNode;
  /** What is not a part of the page itself, such as a pop-up. */
  children?: React.ReactNode;
}) {
  return (
    <Leaving>
      <Paper system="main">
        <div data-page className={`overflow-x-clip ${wideColumn}`}>
          <div className="relative mx-auto max-w-column px-6 pb-9">
            <div className="absolute top-[28px] left-[calc(50%-13px)] h-[213px] w-[272px] rotate-[2.5deg] surface-paper-sun lg:left-[227px]" />

            <header className="relative z-20 -mx-6 h-[68px]">
              <div className="absolute inset-x-[-16.5px] -top-[29.6px] h-[107px] surface-paper min-[480px]:inset-x-[calc(var(--column)/2-50vw-16px)]" />
              <Image
                src="/logo.png"
                alt="Vid Luv Vid U 2027"
                width={57}
                height={59}
                priority
                className="sticks absolute top-[5px] left-[17px] h-auto w-[57px] -rotate-4 drop-shadow-[0_2px_2px_#3a223047]"
              />
              <ProfileMenu className="sticks absolute top-1 right-[17px] [--n:1]">
                {photo}
              </ProfileMenu>
            </header>
            <div className="-mx-6">
              <OfflineStrip />
            </div>
            <main className="relative motion-safe:animate-page-in lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-14">
              <div>
                <h1 className="mt-[11.4px] flex min-h-[42px] items-start gap-[0.3em] text-[28px] leading-[42px] font-bold">
                  สวัสดี
                  {name}
                </h1>

                <section
                  aria-label="กิจกรรม onsite"
                  className="-mx-2 mt-[12.6px] motion-safe:animate-card-in"
                >
                  {pager}
                </section>

                {reminders}
              </div>
              <div>
                <h2 className="mt-[5px] text-[25px] leading-[38px] font-bold lg:mt-[13px]">
                  วันนี้เข้าอะไรดี
                </h2>
                <div className="-mx-2 mt-[10px] flex one-by-one flex-col gap-[10.5px]">
                  <SystemTicket
                    href="/buddy"
                    better={buddyAddress}
                    name={["Buddy", "&Budder"]}
                    about="คุยและทำภารกิจกับคู่"
                    tag={buddyTag}
                    paper="bg-[#e6705a]"
                    frame="bg-[#bcdad5]"
                    pixels={heart}
                    sticks={2}
                    picture={
                      <>
                        <Image
                          src="/envelope.png"
                          alt=""
                          width={96}
                          height={68}
                          loading="eager"
                          className={`sticks idle-float [--n:3] ${object} top-[70px] left-[30px] w-24 rotate-9`}
                        />
                        <Cassette
                          empty
                          className="sticks absolute! top-[92px] -left-1.5 w-[118px] -rotate-7 [--n:4]"
                        />
                      </>
                    }
                  />
                  <SystemTicket
                    href="/care"
                    name={["Mental", "Health"]}
                    about="เช็กอินใจ คุยกับ HR"
                    tag={careTag}
                    paper="bg-[#5fa39f]"
                    frame="bg-[#f3c453]"
                    pixels={smile}
                    sticks={6}
                    picture={
                      <Image
                        src="/mailbox.png"
                        alt=""
                        width={102}
                        height={99}
                        loading="eager"
                        className={`sticks idle-sway [--n:7] ${object} top-[70px] left-2.5 w-[102px] -rotate-3`}
                      />
                    }
                  />
                </div>

                <section
                  aria-label="ประกาศล่าสุด"
                  className="mt-[-2px] -mr-[4.8px] -ml-[4.8px] [animation-delay:0.5s] motion-safe:animate-card-in"
                >
                  {latest}
                </section>
              </div>
            </main>

            {children}
          </div>
          <Opening />
          <FirstToday />
        </div>
      </Paper>
    </Leaving>
  );
}
