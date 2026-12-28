import Image from "next/image";
import { quietButton } from "@/components/ui";
import { songService } from "@/lib/thanks/song";

/** The picture and the song of a message. */
export function Attached({
  id,
  song,
  has_picture,
}: {
  id: string;
  song: string | null;
  has_picture: boolean;
}) {
  return (
    <>
      {has_picture && (
        // Never through the image optimizer, which would keep a copy.
        <Image
          src={`/care/thanks/picture/${id}`}
          alt="รูปที่แนบมากับข้อความ"
          width={320}
          height={240}
          unoptimized
          className="my-2 h-auto max-h-[420px] w-auto max-w-full rounded-control"
        />
      )}
      {song && (
        <a
          href={song}
          target="_blank"
          rel="noreferrer"
          className={`${quietButton} -ml-3 font-sans text-base`}
        >
          ฟังเพลงบน {songService(song)}
        </a>
      )}
    </>
  );
}
