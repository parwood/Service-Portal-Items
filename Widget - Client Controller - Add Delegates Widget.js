api.controller = function ($scope, spUtil, spModal) {
	/* My Delegates - Service Portal widget (client controller) */
	var c = this;

	c.showForm = false;
	c.saving = false;
	resetForm();

	c.openAdd = function () {
		resetForm();
		c.showForm = true;
	};

	c.edit = function (d) {
		c.form = {
			sys_id: d.sys_id,
			start_date: toDate(d.start_date),
			end_date: toDate(d.end_date),
			approvals: d.approvals,
			assignments: d.assignments,
			notifications: d.notifications,
			invitations: d.invitations
		};
		c.delegateField = { name: 'delegate', value: d.delegate, displayValue: d.delegate_name };
		c.showForm = true;
	};

	c.cancel = function () {
		c.showForm = false;
		resetForm();
	};

	c.save = function () {
		var rec = angular.copy(c.form);
		rec.delegate = c.delegateField.value;
		rec.start_date = toStr(c.form.start_date);
		rec.end_date = toStr(c.form.end_date);
		c.saving = true;
		c.server.get({ action: 'save', record: rec }).then(function (r) {
			c.saving = false;
			handleResult(r.data, true);
		}, function () {
			c.saving = false;
			spUtil.addErrorMessage('${Something went wrong. Please try again.}');
		});
	};

	c.remove = function (d) {
		spModal.confirm('${Remove} ' + d.delegate_name + ' ${as your delegate?}').then(function () {
			c.server.get({ action: 'remove', sys_id: d.sys_id }).then(function (r) {
				handleResult(r.data, false);
			});
		});
	};

	c.summary = function (d) {
		var parts = [];
		if (d.approvals) parts.push('${Approvals}');
		if (d.assignments) parts.push('${Assignments}');
		if (d.notifications) parts.push('${All notifications}');
		if (d.invitations) parts.push('${Meeting invitations}');
		return parts;
	};

	function handleResult(serverData, closeOnSuccess) {
		var res = serverData.result || {};
		c.data.delegates = serverData.delegates;
		if (res.ok) {
			spUtil.addInfoMessage(res.message);
			if (closeOnSuccess) {
				c.showForm = false;
				resetForm();
			}
		} else {
			spUtil.addErrorMessage(res.message);
		}
	}

	// <input type="date"> in AngularJS binds Date objects; the server speaks yyyy-MM-dd
	function toDate(str) {
		if (!str) return null;
		var p = str.split('-');
		return new Date(+p[0], +p[1] - 1, +p[2]);
	}

	function toStr(dt) {
		if (!dt || !(dt instanceof Date) || isNaN(dt.getTime())) return '';
		var m = dt.getMonth() + 1, d = dt.getDate();
		return dt.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
	}

	function resetForm() {
		c.form = {
			sys_id: '',
			start_date: toDate(c.data.today),
			end_date: '',
			approvals: true,
			assignments: true,
			notifications: false,
			invitations: false
		};
		c.delegateField = { name: 'delegate', value: '', displayValue: '' };
	}
};
