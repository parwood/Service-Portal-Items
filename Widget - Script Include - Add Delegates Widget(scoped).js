/*
 * OndaroDelegateManager  (GLOBAL scope Script Include)
 * Accessible from: All application scopes
 *
 * Does all sys_user_delegate / sys_user GlideRecord work for the "My Delegates"
 * Service Portal widget so a scoped widget never touches global tables directly
 * (avoids the "refused due to the table's cross-scope access policy" errors).
 *
 * Every read, write and delete is pinned to gs.getUserID(); callers cannot pass
 * in another user, so exposing this to all scopes does not widen access.
 */
var OndaroDelegateManager = Class.create();
OndaroDelegateManager.prototype = {
	NO_END: '2100-12-31 23:59:59',
	FLAGS: ['approvals', 'assignments', 'notifications', 'invitations'],

	initialize: function () {
		this.me = gs.getUserID();
	},

	/* yyyy-MM-dd for today in the user's timezone */
	today: function () {
		return new GlideDateTime().getLocalDate().getValue();
	},

	/* Current and upcoming delegates for the logged-in user (plain objects) */
	list: function () {
		var out = [];
		var now = new GlideDateTime();
		var noEnd = new GlideDateTime(this.NO_END).getValue();
		var gr = new GlideRecord('sys_user_delegate');
		gr.addQuery('user', this.me);
		gr.addEncodedQuery('ends>=' + now.getValue() + '^ORendsISEMPTY');
		gr.orderBy('starts');
		gr.query();
		while (gr.next()) {
			var starts = new GlideDateTime(gr.getValue('starts'));
			var endsVal = gr.getValue('ends');
			var ends = endsVal ? new GlideDateTime(endsVal) : null;
			var open = !ends || ends.getValue() >= noEnd;
			out.push({
				sys_id: gr.getUniqueValue(),
				delegate: gr.getValue('delegate'),
				delegate_name: gr.delegate.getDisplayValue() + '',
				delegate_email: gr.delegate.email + '',
				start_date: starts.getLocalDate().getValue() + '',
				end_date: open ? '' : ends.getLocalDate().getValue() + '',
				starts_display: starts.getLocalDate().getDisplayValue() + '',
				ends_display: open ? gs.getMessage('No end date') : ends.getLocalDate().getDisplayValue() + '',
				status: starts.after(now) ? 'scheduled' : 'active',
				approvals: gr.getValue('approvals') == '1',
				assignments: gr.getValue('assignments') == '1',
				notifications: gr.getValue('notifications') == '1',
				invitations: gr.getValue('invitations') == '1'
			});
		}
		return out;
	},

	/* rec: { sys_id?, delegate, start_date, end_date, approvals, assignments, notifications, invitations } */
	save: function (rec) {
		rec = rec || {};
		var me = this.me;
		var today = this.today();
		var delegateId = (rec.delegate || '') + '';
		if (!delegateId)
			return this._fail('Choose a delegate.');
		if (delegateId == me)
			return this._fail('You cannot be your own delegate.');

		var u = new GlideRecord('sys_user');
		if (!u.get(delegateId) || u.getValue('active') != '1')
			return this._fail('The delegate must be an active user.');

		var datePattern = /^\d{4}-\d{2}-\d{2}$/;
		var startDate = (rec.start_date || today) + '';
		var endDate = (rec.end_date || '') + '';
		if (!datePattern.test(startDate) || (endDate && !datePattern.test(endDate)))
			return this._fail('Enter valid dates.');
		if (endDate && endDate < startDate)
			return this._fail('The end date must be on or after the start date.');
		if (endDate && endDate < today)
			return this._fail('The end date cannot be in the past.');

		var anyFlag = false;
		for (var i = 0; i < this.FLAGS.length; i++)
			if (rec[this.FLAGS[i]] === true || rec[this.FLAGS[i]] == 'true') anyFlag = true;
		if (!anyFlag)
			return this._fail('Select at least one thing to delegate.');

		var gr = new GlideRecord('sys_user_delegate');
		if (rec.sys_id) {
			if (!gr.get(rec.sys_id + '') || gr.getValue('user') != me)
				return this._fail('Delegate record not found.');
		} else {
			var dup = new GlideRecord('sys_user_delegate');
			dup.addQuery('user', me);
			dup.addQuery('delegate', delegateId);
			dup.addEncodedQuery('ends>=' + new GlideDateTime().getValue() + '^ORendsISEMPTY');
			dup.setLimit(1);
			dup.query();
			if (dup.hasNext())
				return this._fail('This person is already your delegate. Edit the existing entry instead.');
			gr.initialize();
		}

		// Dates are in the user's timezone: start of start day, end of end day
		var starts = new GlideDateTime();
		starts.setDisplayValue(startDate + ' 00:00:00', 'yyyy-MM-dd HH:mm:ss');
		var ends = new GlideDateTime();
		if (endDate)
			ends.setDisplayValue(endDate + ' 23:59:59', 'yyyy-MM-dd HH:mm:ss');
		else
			ends.setValue(this.NO_END);

		gr.setValue('user', me);
		gr.setValue('delegate', delegateId);
		gr.setValue('starts', starts.getValue());
		gr.setValue('ends', ends.getValue());
		for (var j = 0; j < this.FLAGS.length; j++) {
			var f = this.FLAGS[j];
			gr.setValue(f, (rec[f] === true || rec[f] == 'true') ? true : false);
		}

		var id = rec.sys_id ? gr.update() : gr.insert();
		if (!id)
			return this._fail('The delegate could not be saved.');
		return { ok: true, message: rec.sys_id ? gs.getMessage('Delegate updated.') : gs.getMessage('Delegate added.') };
	},

	remove: function (sysId) {
		var gr = new GlideRecord('sys_user_delegate');
		if (!sysId || !gr.get(sysId + '') || gr.getValue('user') != this.me)
			return this._fail('Delegate record not found.');
		gr.deleteRecord();
		return { ok: true, message: gs.getMessage('Delegate removed.') };
	},

	_fail: function (msg) {
		return { ok: false, message: gs.getMessage(msg) };
	},

	type: 'OndaroDelegateManager'
};