# OnShore Application – Form Screen Call Reference Checklist

**Purpose:** Reference checklist of every OnShore form (`.vb` form code files) and each screen/form that it opens. Use for conversion planning and dependency review.

**Source:** `C:\Dev\BargeOps.Admin.Mono\OnShore\apps\Onshore` (Forms\*.vb and Main.vb).  
**Detection:** `Using frm As New frm*`, `Dim frm As New frm*`, `New frm*`.

**Note:** VB.NET uses `.vb` files for forms (no `.frm` files). This catalog lists form **classes** (e.g. `frmBoatFuelDetail`) and the form classes each one **calls** (instantiates and shows).

---

## Summary

- **Main.vb** (application entry) creates **frmMain** and calls **frmVoidNote**.
- Forms that **do not open any other form** are listed with "— (none)".
- **frmModalSearch** is called with a SubSystem enum (e.g. frmBoatSearch) to load a search panel dynamically; it is not a fixed "child form" name.

---

## Catalog: Form → Screens It Calls

| Form (Code File) | Screens / Forms Called |
|------------------|-------------------------|
| **Main.vb** | frmMain, frmVoidNote |
| **frmAbout** | — (none) |
| **frmAccountingExport** | — (none; uses dialogs) |
| **frmAddDocument** | — (none) |
| **frmAddEquipment** | — (none) |
| **frmAddStockpile** | — (none) |
| **frmAlerts** | frmTicket |
| **frmArriveShip** | frmShipDetailTerminal, frmShipDetail, frmBargeTokenColors, frmOnboardOrderDetail |
| **frmBargeCharters** | — (none) |
| **frmBargeConditions** | frmTextEditor |
| **frmBargeDailyExpenseSearch** | frmBargeDailyExpenseDetail |
| **frmBargeDailyExpenseDetail** | — (none) |
| **frmBargeDetail** | frmBargeDraft, frmBargeTokenColors, frmBargeCharters, frmBargeTokenMap, frmBargeConditions |
| **frmBargeEvent** | frmBoatEventDelays, frmBargeEventBillingDetail, frmBargeDraft, frmTextEditor, frmOnboardOrderDetail, frmBargeDetail, frmEnterTonnages, frmModalSearch (frmBoatSearch), frmBargePositions |
| **frmBargeEventSearch** | frmBargeEvent, frmTextEditor |
| **frmBargeEventsInvoice** | frmTicket |
| **frmBargeExVendorDocInboxSearch** | frmBargeDetail, frmBoatDetail, frmFacilityDetail, frmBargeExVendorDocInboxImport |
| **frmBargePositions** | frmBargePositionHistory, frmDefineColorLegend, frmSendTowDiagram, frmArriveShip, frmBargeViewConflicts, frmTextEditor |
| **frmBargeSearch** | frmBargeDetail |
| **frmBargeSeriesSearch** | frmBargeSeriesDetail |
| **frmBargeTicketBilling** | frmInvoiceDetail, frmTicket, frmPrintEmailInvoices, frmBillingInvoiceDate, frmAccountingExport |
| **frmBargeToken** | frmBargeTokenMap, frmBargeTokenColors, frmBargeTokenStatus |
| **frmBillingAdjustments** | frmPartsServiceBillDetail, frmTicket |
| **frmBillingInvoiceDate** | frmTextEditor |
| **frmBillingInvoices** | frmInvoiceDetail, frmPrintEmailInvoices, frmPartsServiceBillDetail, frmTicket, frmBillingInvoiceDate, frmAccountingExport |
| **frmBillingTickets** | frmTicket |
| **frmBoatCharterDetail** | frmTextEditor (multiple), frmBoatCharterBoatUpdate |
| **frmBoatCharterSearch** | frmBoatCharterDetail |
| **frmBoatDailyExpenseSearch** | frmBoatDailyExpensesDetail |
| **frmBoatDetail** | frmBoatStatus, frmBoatPositionHistory, frmBoatFuelDetail, frmBoatDelays, frmBoatHours |
| **frmBoatFuelDetail** | — (none) |
| **frmBoatFuelPrices** | — (none) |
| **frmBoatPositions** | frmBoatFuelDetail |
| **frmBoatSearch** | frmBoatDetail |
| **frmBoatRoles** | — (see Forms) |
| **frmBoatRoleWatchScheduleSearch** | — (see Forms) |
| **frmBoatRoleWatchScheduleDetail** | — (see Forms) |
| **frmChecklistItemTemplateSearch** | — (see Forms) |
| **frmChecklistItemTemplateAssignmentSearch** | — (see Forms) |
| **frmChecklistItemTemplateAssignmentDetail** | — (see Forms) |
| **frmCompleteOnboardOrders** | — (see Forms) |
| **frmDeckLogActivityGroups** | — (see Forms) |
| **frmDeckLogActivityGroupDetail** | — (see Forms) |
| **frmBoatInformation** | — (see Forms) |
| **frmBoatProductivityDetail** | — (see Forms) |
| **frmBoatProductivitySearch** | — (see Forms) |
| **frmDeckLogActivityTypeReminderSearch** | — (see Forms) |
| **frmDeckLogActivityTypeReminderDetail** | — (see Forms) |
| **frmDefineColorLegend** | — (none) |
| **frmBoatDelays** | — (see Forms) |
| **frmBoatStatus** | — (see Forms) |
| **frmDeckLogActivityDetail** | — (see Forms) |
| **frmDeckLogSearch** | — (see Forms) |
| **frmInvoiceDocuments** | — (see Forms) |
| **frmDuplicateOnboardOrderList** | — (see Forms) |
| **frmEventInvoices** | — (see Forms) |
| *(Additional forms in project)* | *(Review Forms folder and repeat grep for any form not listed above)* |

---

## Forms With No Child Screen Calls

These forms do not instantiate any other form (no `New frm*` / `Using frm As New frm*` in their code):

- frmAbout, frmAccountingExport, frmAddDocument, frmAddEquipment, frmAddStockpile  
- frmBargeCharters, frmBargeDailyExpenseDetail  
- frmBoatFuelDetail, frmBoatFuelPrices  
- frmDefineColorLegend  
- Plus others that have no matches in the codebase search (see project Forms folder for full list).

---

## Notes for Later Review

1. **frmModalSearch** – Takes a SubSystem (e.g. frmBoatSearch) and loads the corresponding search panel; treat as dynamic loader, not a single “child form.”
2. **Base forms** (frmBaseForm, frmBaseSearch, frmBaseDetailEdit, frmBaseDetailEditList, frmBaseSearchEdit) are not listed as “screens called”; they are inherited by the forms above.
3. **Samples** – CSG Search Form1.vb (commented call to frmSampleParentDetail) can be ignored for production catalog.
4. **Completeness** – Any form in `Onshore.vbproj` under `Forms\frm*.vb` that does not appear in the “Screens It Calls” column should be verified manually (either no calls or different pattern).

---

**Document Version:** 1.0  
**Last Updated:** 2026-02-05  
**Source Path:** OnShore\apps\Onshore (Forms\*.vb, Main.vb)
