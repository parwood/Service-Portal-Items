(function () {
	/*
	 * My Delegates - Service Portal widget (server script)
	 *
	 * Safe to run from a scoped portal: all sys_user_delegate / sys_user access
	 * happens in the GLOBAL Script Include global.OndaroDelegateManager, which is
	 * "Accessible from: All application scopes" and always works on the
	 * logged-in user only.
	 */
	var me = gs.getUserID();

	// Only show on the user's own profile (user_profile page passes ?sys_id=)
	var profileId = $sp.getParameter('sys_id');
	data.isOwnProfile = !profileId || profileId == me;
	data.title = options.title || gs.getMessage('My Delegates');
	data.me = me;
	if (!data.isOwnProfile)
		return;

	var mgr = new global.OndaroDelegateManager();
	data.today = mgr.today();

	if (input && input.action) {
		if (input.action == 'save')
			data.result = mgr.save(input.record);
		else if (input.action == 'remove')
			data.result = mgr.remove(input.sys_id);
		else
			data.result = { ok: false, message: gs.getMessage('Unknown action') };
	}

	data.delegates = mgr.list();
})();