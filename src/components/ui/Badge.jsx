const AUTO = {
  green: ['Active', 'Completed', 'Won', 'Accepted', 'Approved', 'Paid', 'Present', 'Available', 'Received', 'Issued to Client', 'In Storage', 'Reimbursed', 'Invoiced'],
  blue: ['In Progress', 'Quoted', 'On Site', 'In Use', 'Ordered', 'At Site', 'Under Review', 'Normal', 'Partially Paid', 'Partially Accepted'],
  amber: ['Pending', 'New', 'Negotiation', 'On Hold', 'Half Day', 'Leave', 'On Leave', 'Calibration Due', 'Draft', 'High', 'Repair Required', 'In Transit', 'Unpaid'],
  red: ['Rejected', 'Lost', 'Cancelled', 'Absent', 'Under Repair', 'Resigned', 'Urgent', 'Overdue', 'Disposed', 'Inactive'],
  gray: ['Retired', 'Low', 'Holiday', 'Week Off', 'Returned to Supplier'],
};
const toneOf = (v) => Object.keys(AUTO).find((k) => AUTO[k].includes(v)) || 'gray';

export default function Badge({ children, tone }) {
  const t = tone || toneOf(children);
  return <span className={`badge badge-${t}`}><i />{children}</span>;
}
