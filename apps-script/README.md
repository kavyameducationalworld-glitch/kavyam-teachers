# Teacher account service

Install in the existing Apps Script project for the teacher Master web app. Save a copy of the current script and deployment version. Use a test spreadsheet and test deployment first.

1. Set YOUR_MASTER_SPREADSHEET_ID in TeacherAccount.gs to the ID of the Master spreadsheet. The Teachers tab must have Email in A1 and Status in L1. Check that the OAuth client and excluded admin email match the portal.
2. Rename the existing doGet and doPost functions to portalGet_ and portalPost_. Add TeacherAccount.gs as a separate script file. Do not replace the other handlers. Verify the existing Admin summary preserves Inactive and that existing teacher writes cannot bypass suspended/inactive status.
3. Authorize the spreadsheet and external Google token verification requests. Update the same web app deployment to the new version, preserving its URL. The portal requires a readable JSON response from the deployed endpoint, including over browser CORS. Verify GET ?action=accountCapabilities returns protocol teacher-account-v1.
4. With a test teacher check backup, wrong PIN rejection, Google identity confirmation, deactivation, reactivation and deletion. Do not run deletion against real records for testing. Confirm other teachers, notices and demos are unchanged.

No Drive access token or PIN is included in the account request. The web app verifies the Google identity token for the portal client, account and operation, enforces a short validity window, and prevents nonce reuse. Existing unrelated master actions still use the prior handlers. The browser and Master Sheet cannot share a transaction. If interrupted, sign in and retry. Copies previously downloaded, old browser caches on other devices, and service-provider revision histories are outside the deletion scope.
