# Alpha Star Clinic Firestore Database

This Firebase structure follows the desktop flowchart modules and can also be shared by `alphastar-web` and `alphastar-mobile`.

## Main collections

### `users/{uid}`

Firebase Auth profile used for access control.

| Field | Type | Example |
| --- | --- | --- |
| `role` | string | `admin`, `staff`, `patient` |
| `displayName` | string | `Angela Dela Cruz` |
| `email` | string | `staff@alphastar.ph` |
| `linkedId` | string | `STF-001` or `PAT-1001` |
| `status` | string | `active`, `inactive` |
| `createdAt`, `updatedAt` | timestamp | server timestamp |

### `staff/{staffId}`

Desktop admin account management and staff profile data.

Fields: `userId`, `name`, `email`, `contact`, `role`, `schedule`, `status`, `photoURL`, `timeInAt`, `timeOutAt`, `createdAt`, `updatedAt`.

### `patients/{patientId}`

Medical record and patient account directory.

Fields: `userId`, `patientNo`, `name`, `age`, `sex`, `birthdate`, `contact`, `email`, `address`, `bloodType`, `allergies`, `conditions`, `lastVisitAt`, `status`, `createdAt`, `updatedAt`.

Subcollections:

- `patients/{patientId}/consultations/{consultationId}`
- `patients/{patientId}/prescriptions/{prescriptionId}`
- `patients/{patientId}/labResults/{labResultId}`

### `appointments/{appointmentId}`

Shared by desktop, web, and mobile.

Fields: `ref`, `patientId`, `patientUserId`, `patientName`, `contact`, `email`, `doctor`, `date`, `time`, `reason`, `status`, `decisionReason`, `source`, `createdAt`, `updatedAt`.

Recommended statuses: `pending`, `approved`, `confirmed`, `completed`, `rejected`, `cancelled`.

### `queue/{queueId}`

Clinic queue monitoring for staff and TV display.

Fields: `queueNo`, `appointmentId`, `patientId`, `patientName`, `doctor`, `priority`, `status`, `checkInAt`, `calledAt`, `completedAt`, `createdAt`, `updatedAt`.

Recommended statuses: `waiting`, `called`, `in_consultation`, `completed`, `skipped`, `cancelled`.

### `schedules/{scheduleId}`

Doctor schedules and availability calendar.

Fields: `doctor`, `specialty`, `date`, `start`, `end`, `room`, `slots`, `booked`, `status`, `createdAt`, `updatedAt`.

### `inventory/{medicineId}`

Medicine inventory.

Fields: `name`, `generic`, `category`, `stock`, `unit`, `reorder`, `cost`, `price`, `supplier`, `expiry`, `location`, `status`, `createdAt`, `updatedAt`.

Recommended statuses: `in_stock`, `low_stock`, `out_of_stock`.

### `stockTransactions/{transactionId}`

Immutable inventory history.

Fields: `medicineId`, `medicineName`, `type`, `quantity`, `beforeStock`, `afterStock`, `performedBy`, `remarks`, `createdAt`.

Recommended types: `add`, `remove`, `dispense`, `adjust`.

### `settings/clinicAvailability`

Clinic-wide availability settings.

Fields: `days`, `opening`, `closing`, `slotsPerHour`, `unavailableDates`, `updatedAt`.

### `notifications/{notificationId}`

Admin/staff notification center.

Fields: `role`, `userId`, `type`, `title`, `message`, `read`, `refCollection`, `refId`, `createdAt`.

### `auditLogs/{auditId}`

Immutable audit trail for sensitive actions.

Fields: `type`, `source`, `actorId`, `actorName`, `actorEmail`, `actorRole`, `action`, `targetCollection`, `targetId`, `summary`, `details`, `createdAt`.

Mobile patient account creation writes `type: "patient_account_created"` and `source: "mobile"`. Only admins can read this collection in the desktop dashboard.

## System flow

1. Web/mobile creates an appointment in `appointments` with `status: "pending"` and `source: "web"` or `"mobile"`.
2. Desktop admin approves or rejects the booking.
3. Staff confirms the appointment and adds the patient to `queue`.
4. Queue status changes update live for the desktop dashboard and can be read by mobile/web.
5. Consultations, prescriptions, and lab results are saved under the patient record.
6. Medicine stock changes update `inventory` and create a permanent `stockTransactions` record.
7. Important actions create `notifications` and `auditLogs`.
8. Mobile patient signup creates an admin-visible `auditLogs` event so the desktop admin can monitor new patient accounts.

Use Firebase server timestamps for `createdAt` and `updatedAt` when connecting the app code.
