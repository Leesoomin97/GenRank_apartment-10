import { RoomPrototype } from "@/components/room/RoomPrototype";
import { getRoom06Recommendations } from "@/lib/server/genrankRoom06";

export default function Home() {
  return <RoomPrototype recommendations={getRoom06Recommendations()} />;
}
