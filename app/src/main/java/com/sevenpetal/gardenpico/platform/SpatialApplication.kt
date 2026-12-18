package com.sevenpetal.gardenpico.platform

import android.app.Application
import com.pico.spatial.ui.foundation.dsl.launch
import com.sevenpetal.gardenpico.mainApp

class SpatialApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        launch(::mainApp)
    }
}
