var SurePetcareAccessory = require('./SurePetcareAccessory.js');

function SurePetcarePetFlap(log, accessory, device, session, config) {
    SurePetcareAccessory.call(this, log, accessory, device, session);

    this.lock = device;

    this.config = config;

    this.service = this.accessory.getService(global.Service.LockMechanism);

    this.service
        .getCharacteristic(global.Characteristic.LockCurrentState)
        .on('get', this._getLockState.bind(this));

    this.service
        .getCharacteristic(global.Characteristic.LockTargetState)
        .on('set', this._setLockState.bind(this))
        .on('get', this._getLockState.bind(this));

    //add battery service if needed
    this.battery = this.accessory.getService(global.Service.Battery);
    if (this.battery == undefined) {
        this.accessory.addService(global.Service.Battery);
        this.battery = this.accessory.getService(global.Service.Battery);
    }

    this.battery
        .getCharacteristic(global.Characteristic.BatteryLevel)
        .on('get', this._getBatteryLevel.bind(this));

    this.battery
        .getCharacteristic(global.Characteristic.ChargingState)
        .on('get', this._getBatteryChargeState.bind(this));

    this.battery
        .getCharacteristic(global.Characteristic.StatusLowBattery)
        .on('get', this._getBatteryLowLevel.bind(this));
}

SurePetcarePetFlap.prototype = Object.create(SurePetcareAccessory.prototype);

SurePetcarePetFlap.prototype.pollStatus = function(data) {
    for (var index in data.data.devices) {

        var dev = data.data.devices[index];

        if (dev.id == this.lock.id) {
            var state = dev.status.locking.mode;
            state = state >= 1 ? 1 : 0; //Make sure we are only 1 (locked) or 0 (unlocked).
            this.service.updateCharacteristic(global.Characteristic.LockTargetState, state);
            this.service.updateCharacteristic(global.Characteristic.LockCurrentState, state);

            return;
        }
    }
}

SurePetcarePetFlap.prototype._getLockState = function(callback) {
    this.session.getLockStatus(this.lock.id, function(data) {
        var locked = data.status.locking.mode > 0 ? true : false;
        callback(null, locked);
    });
}

SurePetcarePetFlap.prototype._setLockState = function(targetState, callback) {
    var self = this;

    //If we override locking mode in config, use that.
    var lock_mode = targetState;
    if (targetState !== 0) {
        lock_mode = this.config.lock_mode ? this.config.lock_mode : targetState;
    }

    this.session.setLock(this.lock.id, lock_mode, function(data) {
        self.service.updateCharacteristic(global.Characteristic.LockCurrentState, targetState);
        callback(null);
    });
}

SurePetcarePetFlap.prototype._getBatteryLevel = function(callback) {
    var self = this;
    this.session.getLockStatus(this.lock.id, function(data) {
        var battery = self.session.translateBatteryToPercent(data.status.battery);
        callback(null, Math.max(0, Math.min(100, battery)));
    });
}

SurePetcarePetFlap.prototype._getBatteryChargeState = function(callback) {
    callback(null, global.Characteristic.ChargingState.NOT_CHARGEABLE);
}

SurePetcarePetFlap.prototype._getBatteryLowLevel = function(callback) {
    var self = this;
    this.session.getLockStatus(this.lock.id, function(data) {
        var battery = self.session.translateBatteryToPercent(data.status.battery);
        var low_level = 0;
        //See if battery is less than or equal to 25%
        //BATTERY_LEVEL_LOW = 1;
        //BATTERY_LEVEL_NORMAL = 0;
        if (battery <= 25) {
            low_level = 1;
        }
        callback(null, low_level);
    });
}

module.exports = SurePetcarePetFlap;
