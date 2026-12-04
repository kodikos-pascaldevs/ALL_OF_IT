import { Fragment, useState } from "react";
import { CheckCircle2, FileCheck2, Lock } from "lucide-react";

export default function CertificatePage({
  orders,
  certificates,
  role,
  offline,
  onApproveOrder,
  onRejectOrder,
  onConfirmReceipt,
}) {
  const [approvingId, setApprovingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [expandedCertId, setExpandedCertId] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#0F2942]">
          Orders &amp; Loading Certificate
        </h1>
        <p className="mt-1 text-base text-[#0F2942]/75">
          Pending proposals move no lot. Only a named manager approval issues the loading record.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-[#0284C7] bg-white p-3 text-sm font-semibold text-[#0F2942]">
          {statusMsg}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#0F2942]/15 bg-white">
        <div className="overflow-x-auto">
          <table className="table w-full text-sm">
            <thead className="bg-[#F3F6FA] text-xs uppercase tracking-wide text-[#0F2942]/75">
              <tr>
                <th>Order</th>
                <th>Lots</th>
                <th>Buyer / Truck</th>
                <th>Planned / Transit</th>
                <th>Proposed by</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-[#0F2942]/70">
                    No dispatch orders or certificates yet. Propose a dispatch order from the Queue page first.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const cert = certificates.find((c) => c.order_id === order.id);
                  const isApproving = approvingId === order.id;
                  const isRejecting = rejectingId === order.id;
                  const isCertOpen = cert && expandedCertId === cert.id;

                  return (
                    <Fragment key={order.id}>
                      <tr className="border-t border-[#0F2942]/10 hover:bg-[#F3F6FA]/50">
                        <td className="font-bold text-[#0F2942]">
                          <div>{order.id}</div>
                          {cert && (
                            <div className="tabular-nums text-xs font-medium text-[#0284C7]">
                              {cert.id}
                            </div>
                          )}
                        </td>
                        <td className="tabular-nums font-medium text-[#0F2942]">
                          {order.lot_ids.join(", ")}
                        </td>
                        <td className="tabular-nums text-[#0F2942]/85">
                          {order.buyer_code} · {order.truck}
                        </td>
                        <td className="tabular-nums text-[#0F2942]/85">
                          {order.planned_date} · {order.transit_h} h
                        </td>
                        <td className="text-[#0F2942]/80">{order.proposed_by}</td>
                        <td>
                          <span
                            className={`badge badge-sm font-semibold ${
                              order.status === "APPROVED"
                                ? "bg-[#0284C7] text-white"
                                : order.status === "REJECTED"
                                ? "border border-[#0F2942]/30 bg-[#F3F6FA] text-[#0F2942]"
                                : "bg-[#0F2942] text-white"
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {order.status === "PENDING" && (
                              <>
                                {role === "manager" ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={offline || isApproving}
                                      onClick={async () => {
                                        setApprovingId(order.id);
                                        try {
                                          const res = await onApproveOrder(order.id);
                                          setStatusMsg(
                                            res.ok
                                              ? `Approved — ${res.certificate.id} issued.`
                                              : res.detail
                                          );
                                        } finally {
                                          setApprovingId(null);
                                        }
                                      }}
                                      className="btn btn-primary btn-xs h-8 px-3 font-semibold"
                                    >
                                      {isApproving ? "Dispatching..." : "Approve"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={offline}
                                      onClick={() => {
                                        setRejectingId(isRejecting ? null : order.id);
                                        setRejectReason("");
                                      }}
                                      className="btn btn-outline btn-xs h-8 border-[#0F2942]/30 px-3 text-[#0F2942]"
                                    >
                                      Reject
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled
                                    className="btn btn-xs h-8 bg-[#F3F6FA] text-[#0F2942]/60"
                                  >
                                    <Lock className="h-3.5 w-3.5" />
                                    {role === "anonymous" ? "Sign in (401)" : "Managers only (403)"}
                                  </button>
                                )}
                              </>
                            )}

                            {cert && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCertId(isCertOpen ? null : cert.id)
                                  }
                                  className="btn btn-outline btn-xs h-8 border-[#0F2942]/25 px-2.5 text-[#0F2942]"
                                >
                                  <FileCheck2 className="h-3.5 w-3.5" />
                                  {isCertOpen ? "Hide record" : "Record"}
                                </button>
                                <button
                                  type="button"
                                  disabled={offline || Boolean(cert.received_at)}
                                  onClick={() => onConfirmReceipt(cert.id)}
                                  className="btn btn-primary btn-xs h-8 px-3 font-semibold"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {cert.received_at ? "Received" : "Confirm receipt"}
                                </button>
                              </>
                            )}

                            {order.status === "REJECTED" && !cert && (
                              <span className="text-xs text-[#0F2942]/55">Rejected</span>
                            )}
                          </div>
                        </td>
                      </tr>

                      {isRejecting && order.status === "PENDING" && (
                        <tr className="bg-[#F3F6FA]">
                          <td colSpan={7} className="px-4 py-3">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <input
                                type="text"
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Reject reason..."
                                className="input input-bordered input-sm h-9 w-full max-w-xs border-[#0F2942]/25 bg-white"
                              />
                              <button
                                type="button"
                                disabled={offline || !rejectReason.trim()}
                                onClick={() => {
                                  onRejectOrder(order.id, rejectReason);
                                  setRejectReason("");
                                  setRejectingId(null);
                                }}
                                className="btn btn-primary btn-sm h-9"
                              >
                                Confirm reject
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingId(null);
                                  setRejectReason("");
                                }}
                                className="btn btn-ghost btn-sm h-9 text-[#0F2942]"
                              >
                                Cancel
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}

                      {isCertOpen && (
                        <tr className="bg-[#F3F6FA]">
                          <td colSpan={7} className="p-4">
                            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#0284C7] bg-white p-4">
                              <div className="flex items-center gap-4">
                                <div className="grid grid-cols-5 gap-1 rounded-lg border border-[#0F2942]/20 bg-white p-2">
                                  {[
                                    1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0,
                                    1, 1, 1,
                                  ].map((cell, i) => (
                                    <div
                                      key={i}
                                      className={`h-2.5 w-2.5 ${
                                        cell ? "bg-[#0F2942]" : "bg-[#F3F6FA]"
                                      }`}
                                    />
                                  ))}
                                </div>
                                <div className="space-y-1 text-xs tabular-nums text-[#0F2942]/80">
                                  <div className="font-display text-sm font-bold text-[#0F2942]">
                                    Loading Record {cert.id} · Verified
                                  </div>
                                  <div>
                                    <strong>Approved by:</strong> {order.approved_by}
                                  </div>
                                  <div>
                                    <strong>Record / SHA-256:</strong> {cert.sha256}
                                  </div>
                                  <div>
                                    <strong>Verify URL:</strong> /verify/{cert.sha256.slice(0, 12)}...
                                  </div>
                                </div>
                              </div>
                              <p className="max-w-md text-xs text-[#0F2942]/75">
                                This is a loading record with an integrity hash. It is not a food-safety certification and not a legal signature.
                              </p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
