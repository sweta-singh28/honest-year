import { Workspace } from "@/components/workspace";
import { YearProvider } from "@/state/year-context";

export default function HomePage() {
  return (
    <YearProvider>
      <Workspace />
    </YearProvider>
  );
}
