SOFTWARE REQUIREMENTS
SPECIFICATION

Mobile-First Cafeteria Contract
and Meal Management System

Version 1.0  |  First Release (MVP)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

| Document status | Baseline draft for stakeholder validation |
|---|---|
| Prepared date | 14 December 2026 |
| Primary users | Cafeteria owner and authorized staff |
| Initial deployment scope | One cafeteria |
| Application type | Responsive web application; mobile-first |
| Proposed technology | Next.js, Node.js runtime, Tailwind CSS, Prisma ORM, PostgreSQL |

Prepared as the requirements baseline for design, implementation, and acceptance testing.

# Document Control

| Item | Details |
|---|---|
| Document title | Software Requirements Specification - Mobile-First Cafeteria Contract and Meal Management System |
| Document identifier | CAF-SRS-001 |
| Version | 1.0 |
| Status | Baseline draft; requires owner validation before development sign-off |
| Prepared date | 14 December 2026 |
| Intended baseline | First usable release (MVP) |

## Revision History

| Version | Date | Description | Status |
|---|---|---|---|
| 0.1 | 14 Dec 2026 | Initial requirements baseline prepared from the agreed project scope and database design. | Draft |
| 1.0 | 14 Dec 2026 | Structured first-version SRS covering requirements, business rules, data, interfaces, and acceptance criteria. | For validation |

## Review and Approval

The SRS should be reviewed by the cafeteria owner (business stakeholder) and the development team. Approval confirms that the documented workflows and business rules reflect the cafeteria's actual operation.

| Reviewer role | Name | Signature | Date |
|---|---|---|---|
| Cafeteria owner |  |  |  |
| Developer / project representative |  |  |  |

# Table of Contents

1. Introduction

2. Overall Description

3. System Features and Functional Requirements

4. External Interface Requirements

5. Non-Functional Requirements

6. Business Rules

7. Data Requirements and Database Design

8. Use Case Specifications

9. System Workflows

10. Acceptance Criteria

11. Constraints, Assumptions, Dependencies, and Risks

12. Items Requiring Stakeholder Confirmation

Appendix A. Initial Database Data Dictionary

Appendix B. Requirement Traceability Summary

# 1. Introduction

## 1.1 Purpose

This Software Requirements Specification (SRS) defines the requirements for the first release of the Mobile-First Cafeteria Contract and Meal Management System. It describes the system scope, users, functions, business rules, external interfaces, quality requirements, data structure, workflows, and acceptance conditions. It is intended to guide development and provide a basis for reviewing and testing the completed system.

## 1.2 Project Background

The cafeteria currently uses paper-based records to identify students who have meal contracts. During breakfast, lunch, and dinner rush periods, the owner must search paper lists, verify a student's entitlement, mark the record, and communicate the meal request to the kitchen. This manual process takes time, can create queues, and may lead to mistakes or dissatisfaction.

The proposed system replaces the paper lookup and marking process with a mobile-first web application. The owner or authorized staff member searches for a student by a system-generated ID or name, reviews the student's active contract and meal eligibility, and records the meal served.

## 1.3 Product Scope

The first release focuses on digitizing student registration, contract management, payment recording, meal eligibility checking, meal transaction recording, and daily meal summaries for one cafeteria. The central operational goal is to reduce the time required to find a student and confirm whether the student may receive a selected meal.

> Primary objective: A staff member should be able to identify a student, verify the selected meal entitlement, and record the meal from one simple screen without searching paper lists or navigating through multiple pages.

## 1.4 In-Scope Capabilities

- Secure login for the cafeteria owner and authorized staff accounts.
- Student registration, automatic unique student number generation, editing, activation, and deactivation.
- Student search by exact ID and by name.
- Contract creation with start date, end date, amount, status, and permitted meal types.
- Manual recording of payments, including support for more than one payment against a contract.
- Automatic eligibility validation using student status, contract status and dates, confirmed payment total, meal type, and same-day meal history.
- Meal recording with timestamp and staff identity; duplicate prevention for the same student, meal type, and local service date.
- Meal history, correction by voiding an incorrect record, and daily meal summaries.

## 1.5 Out-of-Scope Capabilities for Version 1

- Online student registration, student accounts, student mobile applications, and student self-service portals.
- Online payment gateway integration or automatic bank/mobile-money reconciliation. Payments are entered and confirmed by authorized cafeteria staff.
- Food ordering, menu selection, kitchen production planning, recipe management, stock control, inventory, procurement, and supplier management. Staff continue communicating meal requests to the kitchen using the cafeteria's existing process.
- Payroll, accounting, tax invoicing, and full financial reporting.
- QR-code scanning as a required workflow. The initial release uses manual ID/name search; QR scanning may be added later.
- Offline meal recording and automatic synchronization after reconnection.
- Operating multiple cafeterias from one user-facing deployment. The database is tenant-aware to support a future expansion, but the initial operating scope is one cafeteria.

## 1.6 Intended Audience

| Audience | How this document is used |
|---|---|
| Cafeteria owner | Validate the business process, rules, terminology, and expected reports. |
| Developer / analyst | Design, implement, and maintain the application and database. |
| UI/UX designer | Design the mobile-first screens and interactions. |
| Tester | Create test cases and verify that requirements are satisfied. |
| Future maintainer | Understand the first-release behavior and boundaries before extending the system. |

## 1.7 Definitions and Acronyms

| Term | Definition |
|---|---|
| Cafeteria | The business location providing meals under student contracts. |
| Student | A registered customer who may receive meals under a contract. |
| Student ID | A system-generated, human-readable identifier used to find a student. |
| Contract | An agreement defining the student's contract period, price, and permitted meal types. |
| Meal type | A category of meal: breakfast, lunch, or dinner. |
| Meal record | A database record that confirms a meal was served to a student. |
| Service date | The local calendar date on which a meal is served, using the cafeteria timezone. |
| MVP | Minimum viable product; the smallest useful first release. |
| RBAC | Role-based access control. |
| SRS | Software Requirements Specification. |

# 2. Overall Description

## 2.1 Product Perspective

The product is a responsive web application accessed through a modern browser on a smartphone, tablet, laptop, or desktop computer. It uses a Next.js application with server-side API logic and a PostgreSQL database. Prisma ORM is proposed for database access and schema migrations. The first deployment is configured for one cafeteria, while records are associated with a cafeteria identifier to support future tenant separation.

## 2.2 Product Functions Summary

| Module | Main responsibility |
|---|---|
| Authentication and access | Authenticate owner/staff and restrict actions according to assigned cafeteria role. |
| Student management | Register, identify, search, edit, activate, and deactivate students. |
| Contract management | Create and maintain contract dates, price, and allowed meal types. |
| Payment management | Record confirmed or other payment states and calculate the confirmed amount for a contract. |
| Meal operations | Check eligibility, record meals, prevent duplicate serving records, and show transaction feedback. |
| History and daily reports | Review meal records and count meals served for a selected local date. |

## 2.3 User Classes and Characteristics

| User class | Description | Expected permissions |
|---|---|---|
| Owner | The person responsible for operating the cafeteria and maintaining records. | Full access to student, contract, payment, meal, and report functions; manages staff access if enabled. |
| Authorized staff | An employee permitted by the owner to use the application. | May search students and record meals. Other permissions are limited according to the assigned role. |
| Student | A customer receiving meals under a contract. | No application login or direct system access in Version 1. |

## 2.4 Operating Environment

- Client devices: smartphones and common tablets, with desktop browser support for administration.
- Browsers: current versions of Chrome, Edge, Firefox, and Safari where supported by the deployment platform.
- Application: Next.js running on a Node.js-compatible hosting environment.
- UI framework: Tailwind CSS.
- Database: PostgreSQL managed by a compatible database hosting provider.
- Database access: Prisma ORM and versioned migrations.
- Network: internet connectivity is required for the first release; the application does not guarantee offline operation.

## 2.5 Design and Implementation Constraints

- The user interface shall be mobile-first and optimized for fast operation on a smartphone screen.
- The selected application stack is Next.js, Node.js runtime, Tailwind CSS, PostgreSQL, and Prisma ORM.
- The application shall not expose database credentials or privileged business logic to the browser.
- All tenant-scoped queries and actions shall be restricted to the authenticated user's cafeteria membership.
- The system shall use Africa/Addis_Ababa as the initial cafeteria timezone and ETB as the initial currency configuration. These values must be configurable at the cafeteria level.
- The production hosting plan and database service must permit the intended business use and provide adequate security, backup, and availability for the cafeteria.

## 2.6 Assumptions and Dependencies

- The cafeteria owner will provide accurate student details, contract dates, meal entitlements, contract prices, and payment confirmations.
- The owner or an authorized employee will be responsible for entering and maintaining student and contract records.
- The initial system will operate for one cafeteria. Each student and contract belongs to that cafeteria.
- A contract is eligible for meal service only when the total of confirmed payments is at least the contract amount.
- A student may receive each included meal type no more than once per local service date in Version 1.
- The cafeteria has internet connectivity during meal service and a supported device for staff use.
- The cafeteria will identify an appropriate person to approve staff accounts and corrections.

## 2.7 Future Scalability Direction

The initial data model includes a cafeteria entity and cafeteria memberships. Operational data is associated with a cafeteria, and user permissions are granted through membership records. This provides a foundation for future multi-cafeteria operation without adding multi-tenant user-facing workflows to Version 1. Future expansion may include QR scanning, online payment integration, more detailed staff roles, multiple serving locations, configurable service windows, student notifications, and additional reporting.

# 3. System Features and Functional Requirements

Each requirement below is mandatory for Version 1 unless explicitly marked as optional. “Shall” denotes a required system behavior. Requirements are assigned unique identifiers for implementation and testing.

## 3.1 Authentication and Access Control

| ID | Requirement | Priority |
|---|---|---|
| FR-AUTH-01 | The system shall allow an active registered user to sign in using valid credentials. | Must |
| FR-AUTH-02 | The system shall reject invalid credentials and display a general error message that does not reveal whether an email address exists. | Must |
| FR-AUTH-03 | The system shall allow an authenticated user to sign out and invalidate the active session. | Must |
| FR-AUTH-04 | The system shall prevent inactive users from signing in or continuing to access protected functions. | Must |
| FR-AUTH-05 | The system shall authorize each protected request using the user's cafeteria membership and role. | Must |
| FR-AUTH-06 | The owner shall be able to create or deactivate authorized staff accounts for the cafeteria. | Should |
| FR-AUTH-07 | The system shall not provide public self-service account registration. The initial cafeteria and owner account shall be created through a controlled setup process. | Must |

## 3.2 Student Management

| ID | Requirement | Priority |
|---|---|---|
| FR-STU-01 | The system shall allow an authorized user to register a student with the required full name and optional phone number. | Must |
| FR-STU-02 | The system shall generate a unique student number when a student is registered. | Must |
| FR-STU-03 | The system shall display the student number in a readable format, such as CAF-000125. | Must |
| FR-STU-04 | The system shall prevent duplicate student numbers within the same cafeteria. | Must |
| FR-STU-05 | The system shall allow authorized users to update a student's name and phone number. | Must |
| FR-STU-06 | The system shall allow authorized users to deactivate and reactivate a student without deleting historical records. | Must |
| FR-STU-07 | The system shall display a student's current status on the student detail and meal-checking screens. | Must |

## 3.3 Student Search and Identification

| ID | Requirement | Priority |
|---|---|---|
| FR-SRCH-01 | The main operational screen shall provide a prominent student search input. | Must |
| FR-SRCH-02 | The system shall support exact search by the student's generated ID. | Must |
| FR-SRCH-03 | The system shall support search by full name or a partial name. | Must |
| FR-SRCH-04 | Search results shall show enough identifying information, including student name and student ID, to distinguish students with similar names. | Must |
| FR-SRCH-05 | The system shall allow the user to select a result and view the student's relevant contract and meal information. | Must |
| FR-SRCH-06 | The system shall display a clear “no student found” result when the search has no match. | Must |
| FR-SRCH-07 | The system shall limit name-search results to a manageable first page and shall not download the entire student list to the browser. | Must |

## 3.4 Contract Management

| ID | Requirement | Priority |
|---|---|---|
| FR-CON-01 | The system shall allow an authorized user to create a contract for a registered student. | Must |
| FR-CON-02 | A contract shall include a start date, end date, total amount, status, and at least one permitted meal type before activation. | Must |
| FR-CON-03 | The system shall allow the user to select one or more permitted meal types from the configured meal types. | Must |
| FR-CON-04 | The system shall support breakfast, lunch, and dinner as the initial meal types. | Must |
| FR-CON-05 | The system shall allow a student to have multiple contracts over time. | Must |
| FR-CON-06 | The system shall prevent overlapping active contract periods for the same student unless a future approved rule explicitly permits them. | Must |
| FR-CON-07 | The system shall allow authorized users to suspend or cancel a contract. | Must |
| FR-CON-08 | The system shall show the contract period, status, total amount, included meals, and payment progress on the contract detail view. | Must |
| FR-CON-09 | The system shall determine whether a contract is within its validity period using inclusive start and end dates. | Must |

## 3.5 Payment Management

| ID | Requirement | Priority |
|---|---|---|
| FR-PAY-01 | The system shall allow an authorized user to record a payment against an existing contract. | Must |
| FR-PAY-02 | A payment record shall include amount, payment method, payment status, date/time, and the user who recorded it where applicable. | Must |
| FR-PAY-03 | The system shall support multiple payment records for one contract to allow installments. | Must |
| FR-PAY-04 | The system shall calculate the confirmed payment total by summing confirmed payments and excluding failed, pending, and refunded payments. | Must |
| FR-PAY-05 | The system shall indicate whether the confirmed payment total fully covers the contract amount. | Must |
| FR-PAY-06 | The system shall reject zero or negative payment amounts. | Must |
| FR-PAY-07 | The system shall prevent a normal payment entry from exceeding the remaining contract balance in Version 1. | Should |
| FR-PAY-08 | The system shall retain payment history; a saved payment shall not be silently deleted. | Must |
| FR-PAY-09 | The system shall not treat a payment as confirmed until an authorized user confirms that the money has been received. | Must |

## 3.6 Meal Eligibility Checking

| ID | Requirement | Priority |
|---|---|---|
| FR-ELG-01 | After a student is selected, the system shall display the student's active status and the relevant contract information. | Must |
| FR-ELG-02 | The system shall show breakfast, lunch, and dinner eligibility separately. | Must |
| FR-ELG-03 | The system shall allow a meal only when the student is active, a valid contract is active for the service date, and the selected meal type is included in that contract. | Must |
| FR-ELG-04 | The system shall require the confirmed payment total to cover the full contract amount before a meal can be recorded. | Must |
| FR-ELG-05 | The system shall reject meal service when the contract is suspended, cancelled, not yet started, or expired. | Must |
| FR-ELG-06 | The system shall reject a selected meal that is not included in the student's applicable contract. | Must |
| FR-ELG-07 | The system shall show a clear reason when a meal is unavailable, such as unpaid contract, expired contract, meal not included, inactive student, or already served. | Must |
| FR-ELG-08 | The system shall determine the service date using the cafeteria's configured timezone, not the device's local clock. | Must |
| FR-ELG-09 | The system shall not infer the meal type from the time of day in Version 1; the staff member shall select the meal type being served. | Must |

## 3.7 Meal Recording and Duplicate Prevention

| ID | Requirement | Priority |
|---|---|---|
| FR-MEAL-01 | The system shall allow an authorized user to record a meal only after the eligibility checks succeed. | Must |
| FR-MEAL-02 | A meal record shall store the student, contract, meal type, local service date, exact served timestamp, and serving user. | Must |
| FR-MEAL-03 | The system shall prevent more than one active served record for the same student, meal type, and service date. | Must |
| FR-MEAL-04 | The system shall enforce duplicate prevention in the database as well as in the user interface. | Must |
| FR-MEAL-05 | Meal recording and duplicate validation shall be performed atomically so simultaneous requests cannot create duplicate served records. | Must |
| FR-MEAL-06 | After successful recording, the system shall display immediate confirmation identifying the student and meal type. | Must |
| FR-MEAL-07 | If saving fails, the system shall display an error and shall not show the meal as successfully served. | Must |
| FR-MEAL-08 | The system shall refresh the meal status after a successful record so the same meal is shown as already served. | Must |

## 3.8 Meal History, Corrections, and Reports

| ID | Requirement | Priority |
|---|---|---|
| FR-HIST-01 | The system shall allow authorized users to view a student's meal history. | Must |
| FR-HIST-02 | The system shall allow authorized users to view meal records for a selected service date. | Must |
| FR-HIST-03 | The system shall allow authorized users to void an incorrectly recorded meal and require a reason. | Must |
| FR-HIST-04 | A voided meal record shall remain in the database and retain its original details, with the voiding user, time, and reason recorded. | Must |
| FR-HIST-05 | The system shall allow a replacement meal record after an earlier record has been properly voided, subject to eligibility checks. | Must |
| FR-REP-01 | The system shall display daily counts of served breakfast, lunch, and dinner. | Must |
| FR-REP-02 | The system shall allow the owner to view a daily list of students served for each meal type. | Must |
| FR-REP-03 | Daily report totals shall exclude voided meal records. | Must |
| FR-REP-04 | The system shall use the cafeteria timezone when grouping records into daily reports. | Must |

# 4. External Interface Requirements

## 4.1 User Interface Requirements

- The authenticated landing page shall open on the primary meal-checking screen or make that screen immediately accessible.
- The student search field shall be visually prominent and usable with one hand on a smartphone.
- The student result shall display the student name, generated ID, student status, contract validity, payment status, and permitted meals without requiring navigation to another page.
- Each meal type shall have a clearly distinguishable state: available, already served, or unavailable with a reason.
- Meal actions shall use clear labels and touch targets suitable for mobile devices.
- The interface shall show loading, empty, success, validation-error, and network-error states.
- The interface shall ask for confirmation before a high-impact action such as cancelling a contract or voiding a meal record.
- Student registration and contract management screens may use forms, but they shall not interrupt the primary meal-checking workflow.

## 4.2 Hardware Interfaces

No dedicated hardware is required for Version 1 beyond a smartphone, tablet, laptop, or desktop with a supported browser and internet connectivity. A camera or QR scanner is not required for the first release. QR-code scanning may be added later as an optional identification method.

## 4.3 Software Interfaces

| Interface | Requirement |
|---|---|
| Web client | Responsive browser-based user interface implemented with Next.js and Tailwind CSS. |
| Application API | Server-side application endpoints implemented within the Next.js application using the Node.js runtime. |
| Database | PostgreSQL database accessed through Prisma ORM. |
| Authentication | Secure session-based authentication or an equivalent server-managed authentication mechanism. |
| Hosting | A compatible production hosting provider; Vercel is the initial deployment target, subject to the selected plan and business-use terms. |
| Database hosting | A managed PostgreSQL service with appropriate production backup, security, and connection management. |

## 4.4 Communication Interfaces

- All browser-to-server communication shall use HTTPS in production.
- Database connections shall use encrypted connections when supported by the managed database provider.
- The application shall return clear success and failure responses for student search, eligibility checking, and meal recording.
- The system shall not expose internal database errors, secrets, or stack traces to end users.

# 5. Non-Functional Requirements

## 5.1 Performance

| ID | Requirement | Priority |
|---|---|---|
| NFR-PER-01 | For at least 95% of requests in the target deployment under normal network and database conditions, an ID search shall return student details, contract summary, and meal eligibility within 1 second. | Must |
| NFR-PER-02 | For at least 95% of requests in the target deployment under normal conditions, a meal-recording request shall return a final success or failure result within 1 second. | Must |
| NFR-PER-03 | The system shall use indexed database queries for student ID lookup and the main student/contract/meal-record relationships. | Must |
| NFR-PER-04 | The system shall not load all students or all historical meal records into the browser for normal operations. | Must |
| NFR-PER-05 | Name search shall return a limited, paginated result set. | Must |

## 5.2 Usability and Accessibility

| ID | Requirement | Priority |
|---|---|---|
| NFR-USE-01 | The primary meal-checking workflow shall be usable on a common smartphone without horizontal page scrolling. | Must |
| NFR-USE-02 | The system shall minimize navigation and data entry during meal service; the search, eligibility display, and meal action shall be available in one operational workflow. | Must |
| NFR-USE-03 | The system shall use clear language and consistent labels for breakfast, lunch, dinner, available, served, and unavailable states. | Must |
| NFR-USE-04 | The system shall provide visible feedback for user actions and validation errors. | Must |
| NFR-USE-05 | Core form fields and actions shall be operable using keyboard navigation as well as touch input. | Should |

## 5.3 Security and Privacy

| ID | Requirement | Priority |
|---|---|---|
| NFR-SEC-01 | Protected application functions shall require authentication. | Must |
| NFR-SEC-02 | Passwords shall be stored only as salted, computationally secure password hashes; plaintext passwords shall never be stored. | Must |
| NFR-SEC-03 | Session cookies shall use secure settings appropriate to production, including HttpOnly and Secure flags and an appropriate SameSite policy. | Must |
| NFR-SEC-04 | The server shall enforce role permissions and cafeteria data isolation for every protected read and write operation. | Must |
| NFR-SEC-05 | The application shall validate and normalize user input on the server and use parameterized/ORM database operations. | Must |
| NFR-SEC-06 | The application shall not expose password hashes, database credentials, payment references not needed by the user, or internal error details to unauthorized clients. | Must |
| NFR-SEC-07 | Only the minimum student personal information required for cafeteria operations shall be collected. | Must |
| NFR-SEC-08 | Production data shall be transmitted over HTTPS. | Must |

## 5.4 Reliability and Data Integrity

| ID | Requirement | Priority |
|---|---|---|
| NFR-REL-01 | A meal shall be recorded only if all eligibility and duplicate checks succeed at the time of the transaction. | Must |
| NFR-REL-02 | Meal recording shall be atomic; a partially completed meal transaction shall not be visible as a successful record. | Must |
| NFR-REL-03 | The system shall preserve historical student, contract, payment, and meal data when a student or contract is deactivated, suspended, cancelled, or expired. | Must |
| NFR-REL-04 | A voided meal shall remain traceable and shall not be physically deleted through normal user operations. | Must |
| NFR-REL-05 | The production database shall have a configured backup process and a documented restore procedure before operational launch. | Must |
| NFR-REL-06 | If the network or database is unavailable, the system shall fail safely and shall not display an uncommitted meal as served. | Must |

## 5.5 Maintainability and Scalability

| ID | Requirement | Priority |
|---|---|---|
| NFR-MNT-01 | The application shall separate presentation, business rules, and database access sufficiently to allow future maintenance. | Must |
| NFR-MNT-02 | Database changes shall be managed through version-controlled Prisma migrations. | Must |
| NFR-MNT-03 | Business rules for meal eligibility shall be implemented in server-side logic and not duplicated as the sole enforcement in the client. | Must |
| NFR-MNT-04 | Tenant-related records shall be associated with a cafeteria so future multi-cafeteria operation can be introduced with controlled changes. | Must |
| NFR-MNT-05 | The initial implementation shall support adding future meal types without changing the core contract and meal-recording table structures. | Should |

## 5.6 Compatibility and Configuration

| ID | Requirement | Priority |
|---|---|---|
| NFR-COMP-01 | The interface shall support current mainstream mobile and desktop browsers supported by the selected hosting stack. | Must |
| NFR-COMP-02 | The initial cafeteria timezone shall be Africa/Addis_Ababa and shall be stored as a cafeteria-level configuration. | Must |
| NFR-COMP-03 | The initial currency shall be ETB and shall be stored as a cafeteria-level configuration rather than hard-coded throughout the application. | Must |
| NFR-COMP-04 | The initial interface language shall be English unless the owner confirms another required language before implementation. | Should |

# 6. Business Rules

| ID | Business rule |
|---|---|
| BR-01 | Only students registered in the relevant cafeteria may receive meals through the system. |
| BR-02 | Each student shall have a system-generated student number unique within the cafeteria. The number shall not be reused after deactivation. |
| BR-03 | A student must be ACTIVE to receive a meal. |
| BR-04 | A meal can be served only under a contract whose status is ACTIVE and whose start and end dates include the service date. |
| BR-05 | A contract must be fully paid before any meal under that contract can be served. Confirmed payment total must be greater than or equal to the contract amount. |
| BR-06 | Only confirmed payments count toward the amount paid. Pending, failed, and refunded payments do not count. |
| BR-07 | A student may receive only meal types included in the applicable contract. |
| BR-08 | A student may receive each meal type only once per cafeteria-local service date in Version 1. |
| BR-09 | The system shall use the cafeteria timezone, initially Africa/Addis_Ababa, to determine the service date. |
| BR-10 | A student may have more than one contract over time, but overlapping active contract periods for the same student are not allowed in Version 1. |
| BR-11 | A contract must include at least one meal type and a valid date range before it can be activated. |
| BR-12 | Student and contract deactivation, suspension, cancellation, or expiry shall not delete historical payments or meal records. |
| BR-13 | A meal record can be corrected by an authorized user only by voiding it with a reason. The original record shall remain stored. |
| BR-14 | A successful meal record must identify the student, contract, meal type, service date, served timestamp, and serving user. |
| BR-15 | Only authenticated users with an active membership in the cafeteria may access that cafeteria's records. |
| BR-16 | The application shall not decide which meal is being served based on the current clock time in Version 1; the staff member shall explicitly select the meal type. |
| BR-17 | An owner or authorized staff member is responsible for confirming that money has actually been received before marking a manual payment as confirmed. |

# 7. Data Requirements and Database Design

## 7.1 Data Design Principles

- Use UUID primary keys for internal entity relationships.
- Use a separate human-readable student number for search and communication with students.
- Use foreign keys and unique/check constraints to protect data integrity.
- Keep contract meal entitlements in a junction table because one contract can include multiple meal types.
- Keep payment and meal history as separate transaction records.
- Do not physically delete students, contracts, payments, or meal records through routine application operations.
- Scope business data through cafeteria membership and cafeteria identifiers to prevent cross-cafeteria data access.

## 7.2 Entity Relationship Diagram

The following conceptual ERD shows the nine core tables and their principal relationships. Foreign-key and unique constraints shall be implemented in PostgreSQL.

[Figure: ERD image, not reproduced here. See sections 7.3 to 7.5 for entities and relationships.]

Figure 1. Conceptual entity relationship diagram for Version 1.

## 7.3 Core Entities and Relationships

| Entity | Purpose | Key relationships |
|---|---|---|
| cafeterias | Stores the cafeteria configuration and tenant identity. | One cafeteria has many memberships, students, and contracts. |
| users | Stores owner and staff login identities. | One user may have multiple cafeteria memberships and may record payments or meals. |
| cafeteria_memberships | Connects a user to a cafeteria and assigns a role. | Many-to-many relationship between users and cafeterias. |
| students | Stores registered student identity and status. | One student may have multiple contracts and meal records. |
| contracts | Stores dates, price, and status for a student agreement. | One contract belongs to one student and has meals, payments, and meal records. |
| meal_types | Defines the supported meal categories. | Referenced by contract_meals and meal_records. |
| contract_meals | Defines the meal types included in a contract. | Many-to-many relationship between contracts and meal types. |
| payments | Stores individual payment transactions for a contract. | Many payments may belong to one contract. |
| meal_records | Stores meals actually served. | Each record relates to one student, one contract, one meal type, and one serving user. |

## 7.4 Required Data Fields

The following is the logical data dictionary for the first release. Physical column names may use the project's chosen Prisma naming convention, but the meaning and constraints shall be preserved.

| Entity | Fields and constraints |
|---|---|
| cafeterias | id (UUID, PK); name (required text); timezone (required text, default Africa/Addis_Ababa); currency_code (required CHAR(3), default ETB); created_at; updated_at. |
| users | id (UUID, PK); full_name (required text); email (required, unique); password_hash (required text); is_active (boolean); created_at; updated_at. |
| cafeteria_memberships | cafeteria_id (UUID, PK/FK); user_id (UUID, PK/FK); role (OWNER or STAFF); created_at. Composite primary key: cafeteria_id + user_id. |
| students | id (UUID, PK); cafeteria_id (UUID, FK); student_number (generated BIGINT or equivalent); full_name (required, max 160 characters); phone (optional); status (ACTIVE or INACTIVE); created_at; updated_at. Unique constraint on cafeteria_id + student_number. |
| contracts | id (UUID, PK); cafeteria_id (UUID, FK); student_id (UUID, FK); start_date (DATE); end_date (DATE); total_amount (NUMERIC(12,2)); status (DRAFT, ACTIVE, SUSPENDED, CANCELLED); created_by (user FK); created_at; updated_at. Require end_date >= start_date and total_amount > 0. |
| meal_types | id (integer, PK); code (unique: BREAKFAST, LUNCH, DINNER); name (required); is_active (boolean, optional); sort_order (integer, optional). Seed the three initial meal types. |
| contract_meals | contract_id (UUID, PK/FK); meal_type_id (integer, PK/FK); created_at. Composite primary key: contract_id + meal_type_id. |
| payments | id (UUID, PK); contract_id (UUID, FK); amount (NUMERIC(12,2), greater than zero); method (CASH, BANK_TRANSFER, MOBILE_MONEY, OTHER); status (PENDING, CONFIRMED, FAILED, REFUNDED); reference (optional text); received_by (user FK, nullable for future provider transactions); paid_at (timestamp, nullable until confirmed); created_at; updated_at; updated_by (nullable user FK); refunded_at (nullable timestamp); refunded_by (nullable user FK); refund_reason (nullable text). |
| meal_records | id (UUID, PK); student_id (UUID, FK); contract_id (UUID, FK); meal_type_id (integer, FK); service_date (DATE); served_at (TIMESTAMPTZ); served_by (user FK); status (SERVED or VOIDED); voided_at (nullable timestamp); voided_by (nullable user FK); void_reason (nullable text). |

## 7.5 Relationship and Integrity Requirements

- A student shall belong to exactly one cafeteria in Version 1.
- A contract shall reference a student belonging to the same cafeteria identified by the contract.
- A contract_meals row shall reference an existing contract and an existing meal type.
- A payment shall reference an existing contract and, when manually recorded, the user who recorded it.
- A meal record shall reference the student and the contract that authorizes that student. The system shall verify that the student and contract match.
- A meal record shall reference a meal type included in the referenced contract.
- A database-level partial unique index shall prevent more than one row with status SERVED for the same (student_id, meal_type_id, service_date).
- Contract date range shall be valid; payment amounts shall be positive; contract total amount shall be positive.
- Student number generation shall be concurrency-safe. The application shall not generate the next number by reading MAX(student_number) and adding one.

## 7.6 Indexing Requirements

| Table | Required index or constraint | Purpose |
|---|---|---|
| students | Unique (cafeteria_id, student_number); index on (cafeteria_id, full_name) | Fast ID lookup and cafeteria-scoped name search. |
| contracts | Index on (student_id, start_date, end_date); unique/reference constraints for student and cafeteria | Find applicable contracts and preserve tenant consistency. |
| contract_meals | Primary key (contract_id, meal_type_id) | Fast entitlement lookup and duplicate meal-type prevention. |
| payments | Index on (contract_id, status) | Calculate confirmed payment totals. |
| meal_records | Index on (student_id, service_date); index on (service_date, meal_type_id) | Check prior meals and generate daily reports. |
| meal_records | Partial unique index on (student_id, meal_type_id, service_date) where status = SERVED | Prevent duplicate active served records. |

## 7.7 Data Retention and Time Handling

- Timestamps shall be stored using timezone-aware database types where appropriate (TIMESTAMPTZ in PostgreSQL).
- The cafeteria service date shall be calculated on the server using the cafeteria timezone, initially Africa/Addis_Ababa.
- Historical meal and payment records shall be retained when a student or contract becomes inactive or expires.
- The initial release shall not automatically purge operational records. A retention and deletion policy shall be agreed before production use.
- Backups and database restoration shall be configured at the hosting/database level and verified before launch.

# 8. Use Case Specifications

The primary actor is the owner or authorized staff member. Students do not log into the application in Version 1.

## UC-01 - Sign in

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff |
| Goal | Authenticate and open the cafeteria application. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User opens the application. 2. User enters email and password. 3. System validates credentials and active status. 4. System loads the user's cafeteria membership and role. 5. System opens the meal-checking screen. |
| Alternative / exception flow | Invalid credentials, inactive account, or missing cafeteria membership: show an error and do not open protected screens. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

## UC-02 - Register a student

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff |
| Goal | Create a student record and assign a unique student number. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User opens Student Management. 2. User selects Add Student. 3. User enters required name and optional phone. 4. System validates the data. 5. System generates a unique student number. 6. System saves and displays the student record. |
| Alternative / exception flow | Missing or invalid name: show validation. Duplicate generation conflict: retry safely or return an error without creating a duplicate. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

## UC-03 - Create a contract and record payment

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff |
| Goal | Define the meals, dates, price, and payment for a student. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User selects a student. 2. User creates a contract with dates and total amount. 3. User selects one or more meal types. 4. System validates the dates and meal selection. 5. User records payment received. 6. System calculates confirmed payment total. 7. Contract becomes eligible only when active, within date range, and fully paid. |
| Alternative / exception flow | Invalid dates, no meal type, overlapping active contract, or invalid amount: do not activate the contract and explain the issue. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

## UC-04 - Find a student

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff |
| Goal | Identify a student quickly by ID or name. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User focuses the primary search field. 2. User enters the student ID or name. 3. System searches the current cafeteria. 4. System displays matching student name and ID. 5. User selects the intended student. 6. System displays current contract and meal eligibility. |
| Alternative / exception flow | No match: show “No student found.” Multiple similar names: show IDs and other approved identifiers so the correct student can be selected. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

## UC-05 - Record a meal

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff |
| Goal | Record a meal that the student is entitled to receive. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User finds and selects the student. 2. System displays the eligible meal types and unavailable reasons. 3. User selects the meal being served. 4. Server rechecks student, contract, dates, payment, entitlement, and duplicate status. 5. System writes the meal record atomically. 6. System displays success and marks that meal as already served. |
| Alternative / exception flow | If any check fails, do not save a served record. Show a specific reason such as unpaid, expired, not included, inactive, or already served. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

## UC-06 - View daily meal report

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff with report permission |
| Goal | Review meal counts and students served for a date. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User opens Daily Reports. 2. User selects a date (default today in cafeteria timezone). 3. System retrieves non-voided meal records. 4. System displays breakfast, lunch, and dinner totals and lists. |
| Alternative / exception flow | If there are no records, show zero counts and an empty-state message. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

## UC-07 - Correct a meal record

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff with correction permission |
| Goal | Correct a mistakenly recorded meal while retaining history. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User locates the meal record. 2. User selects Void/Correct. 3. System requests a reason. 4. User confirms. 5. System marks the record VOIDED and stores user, time, and reason. 6. If appropriate, user repeats the meal recording workflow. |
| Alternative / exception flow | If the user lacks permission or no reason is provided, reject the correction. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

## UC-08 - Deactivate a student

| Field | Description |
|---|---|
| Primary actor | Owner / authorized staff |
| Goal | Stop future meal claims for a student without losing history. |
| Preconditions | User is authenticated and has the required cafeteria permission. |
| Main flow | 1. User opens student details. 2. User selects Deactivate. 3. System asks for confirmation. 4. System sets student status to INACTIVE. 5. System retains contracts, payments, and meal history. |
| Alternative / exception flow | If the user cancels confirmation, no change is made. |
| Postcondition | The operation is saved only when all required validation succeeds; otherwise the system leaves the relevant business record unchanged. |

# 9. System Workflows

## 9.1 Primary Rush-Hour Meal Workflow

1. Staff opens the meal-checking screen. The search input is immediately available.
1. Staff enters the student ID or name. Exact ID matches shall be prioritized.
1. System retrieves the matching student and the relevant contract information.
1. System displays breakfast, lunch, and dinner with a clear available/already-served/unavailable state.
1. Staff selects the meal the student requests.
1. Server performs the eligibility checks again immediately before recording.
1. System inserts the meal record using a database transaction and relies on a database uniqueness rule to prevent duplicate serving.
1. System shows a clear confirmation and updates the meal state.

## 9.2 Meal Eligibility Decision

| Check order | Condition | Result when false |
|---|---|---|
| 1 | Student exists in the authenticated cafeteria. | Student not found; no meal can be recorded. |
| 2 | Student status is ACTIVE. | Student is inactive; reject. |
| 3 | There is an ACTIVE contract covering the cafeteria-local service date. | No eligible contract; reject. |
| 4 | Confirmed payments cover the full contract amount. | Contract is unpaid or partially paid; reject. |
| 5 | Selected meal type is included in the contract. | Meal not included; reject. |
| 6 | No non-voided served record exists for the same student, meal type, and service date. | Already served; reject. |
| 7 | User has permission to record meals for this cafeteria. | Access denied; do not save. |
| All | All checks pass. | Record the meal atomically and return success. |

## 9.3 Payment Status Calculation

The confirmed payment total for a contract is the sum of payment records whose status is CONFIRMED. Records marked PENDING, FAILED, or REFUNDED are excluded. The contract is considered fully paid when the confirmed payment total is greater than or equal to the contract total amount. This calculated state shall be used for eligibility; the system should not rely on a manually maintained is_paid flag.

## 9.4 Contract Expiration

A contract is within its date range when the cafeteria-local service date is greater than or equal to start_date and less than or equal to end_date. A contract outside this range is not eligible even if its stored status is ACTIVE. The system may display “Expired” as a derived status without requiring an additional stored contract status value.

# 10. Acceptance Criteria

The first release may be accepted when the following scenarios pass in the target deployment environment and the cafeteria owner confirms that the main workflow matches the real operation.

| ID | Test scenario | Expected result |
|---|---|---|
| AT-01 | Register and identify a student | An authorized user registers a student. The system assigns one unique student number and the student can be found by exact ID. |
| AT-02 | Search by name | A user searches by full or partial name. Matching students display with IDs so the correct student can be selected. |
| AT-03 | Show contract meals | A student with a valid paid contract sees only the meal types included in that contract as eligible. |
| AT-04 | Block unpaid contract | A student with no confirmed payment or only partial confirmed payment cannot have a meal recorded. |
| AT-05 | Block expired contract | A student whose contract end date is before the service date cannot have a meal recorded. |
| AT-06 | Block meal outside contract | A student with a lunch-only contract cannot have breakfast or dinner recorded. |
| AT-07 | Record eligible meal | An active student with a fully paid, active contract can have an included meal recorded; the system shows a success confirmation. |
| AT-08 | Prevent duplicate meal | After lunch is recorded, a second lunch attempt for the same student and service date is rejected. |
| AT-09 | Allow different meal types | When the contract includes lunch and dinner, a student may have lunch and dinner recorded once each on the same service date. |
| AT-10 | Void incorrect record | An authorized user can void an incorrect meal with a reason. The record remains visible in history as voided and is excluded from daily totals. |
| AT-11 | Daily summary | The report for a selected service date shows counts by breakfast, lunch, and dinner and excludes voided records. |
| AT-12 | Tenant isolation | A user cannot search, read, or change students and contracts belonging to a cafeteria where the user has no membership. |
| AT-13 | Mobile operation | The primary search, eligibility, and meal-recording workflow is usable on a smartphone without horizontal scrolling. |
| AT-14 | Performance | In the target environment with stable internet and database availability, at least 95% of ID-search and meal-recording requests meet their respective 1-second response targets. |
| AT-15 | Failure handling | When the server or database is unavailable, the interface shows an error and does not claim a meal was recorded. |

# 11. Constraints, Assumptions, Dependencies, and Risks

## 11.1 Constraints

- Internet connectivity is required for live student lookup and meal recording in Version 1.
- The first release is designed for one cafeteria and does not provide a cafeteria discovery or self-service tenant signup flow.
- Only manual payment recording is included; external payment confirmation is not integrated.
- The first release enforces one serving of each meal type per student per service date.
- The first release does not include automatic meal time windows or time-of-day-based meal selection.

## 11.2 Dependencies

- The owner supplies the correct student and contract data.
- The deployment platform supports the selected Node.js/Next.js application runtime.
- The database provider supports the required PostgreSQL constraints, indexes, transactions, and backup/restore capabilities.
- The owner provides an internet-connected device and authorizes staff accounts as required.

## 11.3 Risks and Mitigations

| Risk | Potential impact | Mitigation |
|---|---|---|
| Poor or interrupted internet | Search and meal recording may be delayed or unavailable. | Use a stable connection; display a clear error; do not show uncommitted meals as served. Consider offline mode only as a separately designed future feature. |
| Incorrect student or contract data | Eligible students may be rejected or ineligible students may be accepted. | Validate registration and contract information; provide clear edit functions; confirm data with the owner before migration. |
| Duplicate or simultaneous meal requests | A student may be marked more than once. | Use atomic transactions and a PostgreSQL partial unique index, not only frontend button disabling. |
| Unauthorized access | Student or payment data may be exposed or changed. | Use authentication, role permissions, HTTPS, secure password hashing, and cafeteria-scoped access checks. |
| Free hosting limits or unsuitable terms | The deployed system may become unavailable or may not be permitted for business use. | Confirm commercial-use terms, quotas, backups, and operating costs before production launch. |
| Unclear contract/payment policy | Eligibility behavior may not match the owner's actual arrangements. | Confirm installment, refund, renewal, and partial-payment rules with the owner before implementation sign-off. |

# 12. Items Requiring Stakeholder Confirmation

The requirements above use explicit first-version defaults so that design and implementation can proceed. The cafeteria owner must confirm the following details before the SRS is treated as an approved baseline. A change to any item may affect the database, interface, or acceptance tests.

| ID | Question to confirm | Default documented in this SRS |
|---|---|---|
| DEC-01 | Must a contract be paid in full before a student can receive any meal, or are partially paid contracts allowed to provide meals? | Full payment is required before eligibility. |
| DEC-02 | Can the student receive each meal type more than once per day? | One serving per meal type per local service date. |
| DEC-03 | Are there defined time windows for breakfast, lunch, and dinner? | No time-window enforcement; staff select the meal type. |
| DEC-04 | What details are required to register a student besides full name? | Full name required; phone number optional. |
| DEC-05 | Can a student have overlapping contracts, for example separate lunch and dinner contracts on the same dates? | Overlapping active contract periods are prevented. Meal combinations are represented inside one contract. |
| DEC-06 | Who can record meals and who can correct mistakes? | Owner can do both; staff access is permission-controlled. |
| DEC-07 | Should the initial interface be English, Afaan Oromo, Amharic, or more than one language? | English initially; localization can be added if required. |
| DEC-08 | What daily summary is most useful to the owner: meal counts only, served-student lists, or both? | Both counts and student lists are included. |
| DEC-09 | Should a student ID be printed or sent to the student, and should QR code be introduced later? | Human-readable generated ID; QR scanning is deferred. |
| DEC-10 | What is the policy for refunds, cancelled contracts, and payments entered by mistake? | Payment history is retained; refund/correction workflow requires owner approval and implementation detail. |
| DEC-11 | How many staff accounts and simultaneous devices are expected during rush hour? | Not fixed; verify with the owner and performance-test before launch. |
| DEC-12 | What backup frequency and retention period are required by the owner? | A production backup and tested restore process are required; exact frequency/retention must be set with the chosen provider. |

# Appendix A. Initial Database Data Dictionary

## A.1 Enumerated Values

| Field | Allowed values | Meaning |
|---|---|---|
| students.status | ACTIVE, INACTIVE | Whether the student may use the system. INACTIVE blocks meal eligibility. |
| cafeteria_memberships.role | OWNER, STAFF | Role assigned to a user for a cafeteria. |
| contracts.status | DRAFT, ACTIVE, SUSPENDED, CANCELLED | Operational state. Expiration is derived from end_date. |
| payments.method | CASH, BANK_TRANSFER, MOBILE_MONEY, OTHER | How money was received. |
| payments.status | PENDING, CONFIRMED, FAILED, REFUNDED | Payment state; only CONFIRMED contributes to paid total. |
| meal_records.status | SERVED, VOIDED | Whether the transaction counts as a served meal. |
| meal_types.code | BREAKFAST, LUNCH, DINNER | Initial meal categories. |

## A.2 Suggested Seed Records

| meal_types.id | code | name | sort_order |
|---|---|---|---|
| 1 | BREAKFAST | Breakfast | 1 |
| 2 | LUNCH | Lunch | 2 |
| 3 | DINNER | Dinner | 3 |

## A.3 Key Database Constraints

- Unique user email.
- Unique student number within a cafeteria (or globally unique sequence if chosen by implementation).
- Unique cafeteria membership per user and cafeteria.
- Unique contract-meal pair (contract_id, meal_type_id).
- Positive contract and payment amounts.
- Valid contract date range (end_date >= start_date).
- No overlapping active contracts for the same student during Version 1.
- Partial unique index preventing duplicate SERVED records for (student_id, meal_type_id, service_date).
- Foreign-key rules ensuring student, contract, meal type, payment, and user references exist and belong to the same cafeteria where applicable.

# Appendix B. Requirement Traceability Summary

| Business objective | Related requirements | Verification |
|---|---|---|
| Reduce time spent searching paper lists. | FR-SRCH-01 to FR-SRCH-07; NFR-PER-01; NFR-USE-01 to NFR-USE-04. | AT-01, AT-02, AT-14, AT-13. |
| Confirm the student is registered and active. | FR-STU-01 to FR-STU-07; FR-ELG-01; BR-01 to BR-03. | AT-01, AT-12. |
| Allow only contract-permitted meals. | FR-CON-01 to FR-CON-09; FR-ELG-02 to FR-ELG-06; BR-04 to BR-07. | AT-03, AT-05, AT-06. |
| Ensure only paid contracts receive meals. | FR-PAY-01 to FR-PAY-09; FR-ELG-04; BR-05 and BR-06. | AT-04. |
| Prevent duplicate meal marking. | FR-MEAL-03 to FR-MEAL-05; BR-08. | AT-08, AT-09. |
| Maintain accurate daily meal history. | FR-MEAL-02; FR-HIST-01 to FR-HIST-05; FR-REP-01 to FR-REP-04. | AT-10, AT-11. |
| Protect cafeteria and student data. | FR-AUTH-01 to FR-AUTH-06; NFR-SEC-01 to NFR-SEC-08; BR-15. | AT-12. |

END OF SOFTWARE REQUIREMENTS SPECIFICATION

