import { Sparkles } from "lucide-react";
import { useImport } from "@/state/use-import";
import { Button, ErrorMessage, SectionIntro } from "./ui";
import type { StepProps } from "./workspace";

/** Shown on every step until there is a year to work with, so no tab is a dead end. */
export function EmptyYear({ goTo, stepLabel }: StepProps & { stepLabel: string }) {
  const { loadSample, error } = useImport();

  return (
    <section>
      <SectionIntro title={`${stepLabel} needs a year first`}>
        Add your own files, or load the fictional 2026 of Asha, a product designer in Pune, and see this step work now.
      </SectionIntro>
      <div className="flex flex-wrap gap-3">
        <Button onClick={loadSample}>
          <Sparkles aria-hidden className="size-4" />
          Load sample year
        </Button>
        <Button variant="secondary" onClick={() => goTo("import")}>
          Add my own year
        </Button>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
  );
}
