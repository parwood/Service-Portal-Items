(function () {
	/*
	 * My Delegates - Service Portal widget (server script)
	 *
	 * Manages sys_user_delegate records for the logged-in user only.
	 * sys_user_delegate is normally admin/delegate_admin only, so this script
	 * uses GlideRecord and enforces ownership itself: every query and write is
	 * pinned to user = gs.getUserID(). Nothing from the client can change that.
	 */
	var me = gs.getUserID();
	var NO_END = '2100-12-31 23:59:59'; // used when the user leaves End blank

	// Only show on the user's own profile (user_profile page passes ?sys_id=)
	var profileId = $sp.getParameter('sys_id');
	data.isOwnProfile = !profileId || profileId == me;
	data.title = options.title || gs.getMessage('My Delegates');
	data.me = me;
	if (!data.isOwnProfile)
		return;

	data.today = new GlideDateTime().getLocalDate().getValue(); // yyyy-MM-dd, user's timezone

	if (input && input.action) {
		var result;
		if (input.action == 'save')
			result = saveDelegate(input.record || {});
		else if (input.action == 'remove')
			result = removeDelegate(input.sys_id);
		data.result = result || { ok: false, message: gs.getMessage('Unknown action') };
	}

	data.delegates = loadDelegates();

	// ---------------------------------------------------------------- helpers

	function loadDelegates() {
		var list = [];
		var now = new GlideDateTime();
		var gr = new GlideRecord('sys_user_delegate');
		gr.addQuery('user', me);
		gr.addEncodedQuery('ends>=' + now.getValue() + '^ORendsISEMPTY');
		gr.orderBy('starts');
		gr.query();
		while (gr.next()) {
			var starts = new GlideDateTime(gr.getValue('starts'));
			var endsVal = gr.getValue('ends');
			var ends = endsVal ? new GlideDateTime(endsVal) : null;
			var noEnd = !ends || ends.getValue() >= new GlideDateTime(NO_END).getValue();
			list.push({
				sys_id: gr.getUniqueValue(),
				delegate: gr.getValue('delegate'),
				delegate_name: gr.delegate.getDisplayValue(),
				delegate_email: gr.delegate.email.toString(),
				start_date: starts.getLocalDate().getValue(),
				end_date: noEnd ? '' : ends.getLocalDate().getValue(),
				starts_display: starts.getLocalDate().getDisplayValue(),
				ends_display: noEnd ? gs.getMessage('No end date') : ends.getLocalDate().getDisplayValue(),
				status: starts.after(now) ? 'scheduled' : 'active',
				approvals: gr.getValue('approvals') == '1',
				assignments: gr.getValue('assignments') == '1',
				notifications: gr.getValue('notifications') == '1',
				invitations: gr.getValue('invitations') == '1'
			});
		}
		return list;
	}

	function saveDelegate(rec) {
		var delegateId = (rec.delegate || '') + '';
		if (!delegateId)
			return fail('Choose a delegate.');
		if (delegateId == me)
			return fail('You cannot be your own delegate.');

		var u = new GlideRecord('sys_user');
		if (!u.get(delegateId) || u.getValue('active') != '1')
			return fail('The delegate must be an active user.');

		var datePattern = /^\d{4}-\d{2}-\d{2}$/;
		var startDate = (rec.start_date || data.today) + '';
		var endDate = (rec.end_date || '') + '';
		if (!datePattern.test(startDate) || (endDate && !datePattern.test(endDate)))
			return fail('Enter valid dates.');
		if (endDate && endDate < startDate)
			return fail('The end date must be on or after the start date.');
		if (endDate && endDate < data.today)
			return fail('The end date cannot be in the past.');

		var flags = ['approvals', 'assignments', 'notifications', 'invitations'];
		var anyFlag = false;
		for (var i = 0; i < flags.length; i++)
			if (rec[flags[i]]) anyFlag = true;
		if (!anyFlag)
			return fail('Select at least one thing to delegate.');

		var gr = new GlideRecord('sys_user_delegate');
		if (rec.sys_id) {
			// Editing: the record must exist AND belong to the current user
			if (!gr.get(rec.sys_id) || gr.getValue('user') != me)
				return fail('Delegate record not found.');
		} else {
			// Block a second open record for the same delegate
			var dup = new GlideRecord('sys_user_delegate');
			dup.addQuery('user', me);
			dup.addQuery('delegate', delegateId);
			dup.addEncodedQuery('ends>=' + new GlideDateTime().getValue() + '^ORendsISEMPTY');
			dup.setLimit(1);
			dup.query();
			if (dup.hasNext())
				return fail('This person is already your delegate. Edit the existing entry instead.');
			gr.initialize();
		}

		// Dates are entered in the user's timezone: start of start day, end of end day
		var starts = new GlideDateTime();
		starts.setDisplayValue(startDate + ' 00:00:00', 'yyyy-MM-dd HH:mm:ss');
		var ends = new GlideDateTime();
		if (endDate)
			ends.setDisplayValue(endDate + ' 23:59:59', 'yyyy-MM-dd HH:mm:ss');
		else
			ends.setValue(NO_END);

		gr.setValue('user', me);
		gr.setValue('delegate', delegateId);
		gr.setValue('starts', starts.getValue());
		gr.setValue('ends', ends.getValue());
		for (var j = 0; j < flags.length; j++)
			gr.setValue(flags[j], rec[flags[j]] ? true : false);

		var id = rec.sys_id ? gr.update() : gr.insert();
		if (!id)
			return fail('The delegate could not be saved.');
		return {
			ok: true,
			message: rec.sys_id ? gs.getMessage('Delegate updated.') : gs.getMessage('Delegate added.')
		};
	}

	function removeDelegate(sysId) {
		var gr = new GlideRecord('sys_user_delegate');
		if (!sysId || !gr.get(sysId) || gr.getValue('user') != me)
			return fail('Delegate record not found.');
		gr.deleteRecord();
		return { ok: true, message: gs.getMessage('Delegate removed.') };
	}

	function fail(msg) {
		return { ok: false, message: gs.getMessage(msg) };
	}
})();
