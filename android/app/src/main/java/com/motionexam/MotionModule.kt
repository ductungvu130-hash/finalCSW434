package com.motionexam

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

/** Legacy native module for a teaching lab (Android, React Native CLI). */
class MotionModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    private val manager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val accelerometer = manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private var listener: SensorEventListener? = null
    private var lastSample = doubleArrayOf(0.0, 0.0, 0.0)
    private var receivedSample = false

    override fun getName() = "MotionModule"

    @ReactMethod
    fun isAvailable(promise: Promise) {
        promise.resolve(accelerometer != null)
    }

    @ReactMethod
    fun getCurrentMotion(promise: Promise) {
        if (!receivedSample) {
            promise.reject("NO_SAMPLE", "Start tracking and wait for a sensor sample")
            return
        }
        promise.resolve(toMap(lastSample[0], lastSample[1], lastSample[2]))
    }

    @ReactMethod
    fun startTracking(promise: Promise) {
        val sensor = accelerometer
        if (sensor == null) {
            promise.reject("NO_SENSOR", "Accelerometer is not available")
            return
        }
        if (listener != null) {
            promise.resolve(true)
            return
        }
        val current = object : SensorEventListener {
            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

            override fun onSensorChanged(event: SensorEvent) {
                val x = event.values[0].toDouble()
                val y = event.values[1].toDouble()
                val z = event.values[2].toDouble()
                lastSample = doubleArrayOf(x, y, z)
                receivedSample = true
                context.getJSModule(
                    DeviceEventManagerModule.RCTDeviceEventEmitter::class.java
                ).emit("MotionChanged", toMap(x, y, z))
            }
        }
        val registered = manager.registerListener(current, sensor, SensorManager.SENSOR_DELAY_UI)
        if (!registered) {
            promise.reject("SENSOR_ERROR", "Unable to register accelerometer listener")
            return
        }
        listener = current
        promise.resolve(true)
    }

    @ReactMethod
    fun stopTracking(promise: Promise) {
        stopInternal()
        promise.resolve(true)
    }

    @ReactMethod
    fun addListener(eventName: String) { /* Required by NativeEventEmitter */ }

    @ReactMethod
    fun removeListeners(count: Int) { /* Required by NativeEventEmitter */ }

    private fun toMap(x: Double, y: Double, z: Double) = Arguments.createMap().apply {
        putDouble("x", x)
        putDouble("y", y)
        putDouble("z", z)
    }

    private fun stopInternal() {
        listener?.let { manager.unregisterListener(it) }
        listener = null
    }

    override fun invalidate() {
        stopInternal()
        super.invalidate()
    }
}
