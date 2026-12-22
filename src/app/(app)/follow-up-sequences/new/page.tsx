import { requireScope, blockFinanceManagerFromSales } from "@/lib/queries/scope";
import { NewSequenceForm } from "@/components/sequences/NewSequenceForm";

export default async function NewSequencePage() {
  blockFinanceManagerFromSales(await requireScope());
  return <NewSequenceForm />;
}
