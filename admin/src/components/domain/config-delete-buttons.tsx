"use client";

import { deleteCandidateAction, deletePositionAction } from "@/lib/actions";
import { ConfirmDeleteButton } from "./confirm-delete-button";

export function DeletePositionButton({
  electionId,
  positionId,
  positionName,
}: {
  electionId: string;
  positionId: string;
  positionName: string;
}) {
  return (
    <ConfirmDeleteButton
      title={`Hapus jabatan "${positionName}"?`}
      description="Seluruh kandidat di dalam jabatan ini juga akan dihapus dari konfigurasi DRAFT."
      ariaLabel={`Hapus jabatan ${positionName}`}
      onConfirm={() => deletePositionAction(electionId, positionId)}
    />
  );
}

export function DeleteCandidateButton({
  electionId,
  positionId,
  candidateId,
  candidateName,
}: {
  electionId: string;
  positionId: string;
  candidateId: string;
  candidateName: string;
}) {
  return (
    <ConfirmDeleteButton
      title={`Hapus kandidat "${candidateName}"?`}
      description="Kandidat akan dihapus dari jabatan ini selama periode masih berstatus DRAFT."
      ariaLabel={`Hapus kandidat ${candidateName}`}
      buttonLabel="Hapus"
      onConfirm={() =>
        deleteCandidateAction(electionId, positionId, candidateId)
      }
    />
  );
}
