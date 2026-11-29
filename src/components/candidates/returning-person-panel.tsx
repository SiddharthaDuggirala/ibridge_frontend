import { Link } from "react-router";
import { UserCheck } from "lucide-react";

import {Button} from "@/components/ui/button"; 
import type {ReturningPerson} from "@/types/candidate";


interface ReturningPersonPanelProps {
    person: ReturningPerson;
    onTakeOver: () => void;
    isTakingOver: boolean;
}


// Shown in "New candidate" when the PAN/Aadhaar typed already belongs to someone: who they are, and what you may do.

export function ReturningPersonPanel({ person, onTakeOver, isTakingOver }: ReturningPersonPanelProps) {

    return(
        <div className="flex gap-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
            <UserCheck className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-2">
                
                <p>
                    <span className="font-medium">{person.name ?? "This person"}</span> is already in Company
                    {" · "}
                    {person.status}
                    {person.since ? ` since ${person.since}` : ""}
                    {" · "}
                    added by {person.owner}
                </p>
                
                {person.reason ? <p>{person.reason}</p> : null}
                {person.can_take_over ? (
                    <Button type="button" size="sm" onClick={onTakeOver} disabled={isTakingOver}>
                      {isTakingOver ? "Taking over…" : "Take over this record"}
                    </Button>
                  ) : person.candidate_id !== null ? (
                    <Link to={`/candidates/${person.candidate_id}`} className="font-medium underline">
                      Open their record
                    </Link>
                  ) : null}
            </div>
        </div>
    )
}


